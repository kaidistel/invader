const PLAYER_API='https://participants.darts.web.gc.pdcservices.co.uk/v2/';
const FIXTURE_API='https://fixtures.darts.web.gc.pdcservices.co.uk/v2/';
const IMG_API='https://images.gc.pdcservices.co.uk/';
const artwork={
  'Luke Littler':'luke-littler','Martin Schindler':'martin-schindler','Max Hopp':'max-hopp',
  'Gabriel Clemens':'gabriel-clemens','Michael van Gerwen':'michael-van-gerwen','Paul Krohne':'paul-krohne'
};
const names={'gb-eng':'England','gb-nir':'Nordirland','gb-sct':'Schottland','gb-wls':'Wales'};
const display = new Intl.DisplayNames('de',{type:'region'});
const clean=s=>String(s??'').normalize('NFD').toLowerCase().replace(/[^a-z]/g,'');
const aliases={rudievanstaden:'rudivanstaden',davidpijl:'davidfidler',kamcheng:'kamwengcheng',stefkusters:'stefkosters',richieedhouse:'ritchieedhouse'};
export const normalizePlayer=s=>aliases[clean(s)]||clean(s);
export const countryName=code=>names[code?.toLowerCase()]??(/^[A-Z]{2}$/.test(code??'')?display.of(code):'');
export function playerIndex(dataset){
  return new Map(Object.entries(dataset).filter(([id,p])=>/^\d+$/.test(id)&&p?.name&&/^[A-Z]{2}(?:-[A-Z]{3})?$/.test(p.country)).map(([id,p])=>[normalizePlayer(p.name),{...p,id}]));
}
export function photoFor(player){
  if(artwork[player?.name])return './art/'+artwork[player.name]+'.webp';
  if(player?.id==='380')return 'https://www.cosmodarts.jp/wp-content/uploads/2017/08/David-CAMERON-01-1.jpg';
  return /^[\da-f-]{36}\.(?:png|jpe?g|webp)$/i.test(player?.image??'')?IMG_API+player.image+'?imwidth=160':null;
}
export function estimateThrow(match,official){
  const session=Date.parse(match.starts_at??'');
  if(!Number.isFinite(session))return null;
  const stamp=official?.startDate+'T'+official?.startTime+'Z';
  const converted=Date.parse(stamp);
  if(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(stamp)&&converted>=session&&converted-session<=5*3600000&&
     (converted!==session||match.session_order===1||match.round_no===7)){
    return {stamp,confirmed:official.status==='Result',source:'PDC'};
  }
  if(!match.session_order)return null;
  const delta=(match.session_order-1)*(match.sets_to_win<=3 ? 45 : 55);
  return {stamp:new Date(session+delta*60000).toISOString(),confirmed:false,source:'Schätzung nach Reihenfolge'};
}
export function summarizeForm(events,id,cutoff,limit=5){
  const unique=new Set();
  const time = a => Date.parse(a.startDate+'T'+(/^\d{2}:\d{2}:\d{2}$/.test(a.startTime)?a.startTime:'23:59:59')+'Z');
  return [...events].sort((a,b)=>time(b.attributes)-time(a.attributes))
    .filter(x=>{
      const a=x.attributes, left=String(a.participant1ID),right=String(a.participant2ID), winner=String(a.winnerParticipantID);
      if(left!==id&&right!==id||a.status!=='Result'||winner!==left&&winner!==right||left==='null'||right==='null'||
         !/^\d+$/.test(String(x.id))||unique.has(x.id)||!(time(a)<cutoff))return false;
      unique.add(x.id);return true;
    }).slice(0,limit).map(x=>{
      const a=x.attributes, home=String(a.participant1ID)===id, opponent=home?a.participant2:a.participant1;
      return {id:String(x.id),won:String(a.winnerParticipantID)===id,home,date:a.startDate,
        opponent:[opponent?.firstName,opponent?.lastName].filter(Boolean).join(' '),
        level:a.tournament?.name||null};
    });
}
async function request(url){
 const r=await fetch(url,{headers:{accept:'application/json'},signal:AbortSignal.timeout(9000)});
 if(!r.ok)throw Error('PDC '+r.status);
 return r.json();
}
const cache=new Map();
function memo(key,loader){
 const prior=cache.get(key);
 if(prior&&prior.expires>Date.now())return prior.value;
 const value=loader().catch(error=>{cache.delete(key);throw error;});
 cache.set(key,{value,expires:Date.now()+5*60000});return value;
}
const finite=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
export async function fetchPlayerStats(playerId,cutoff){
 const id=String(playerId??'');
 if(!/^\d+$/.test(id))return null;
 const latest=await memo('player:'+id,async()=>{
  const links=[PLAYER_API+id,...[1,2].map(n=>FIXTURE_API+'?filter=participant'+n+'ID:eq:'+id+'&filter=status:eq:Result&page.size=15')];
  const [detail,a,b]=await Promise.allSettled(links.map(request));
  const attr=detail.status==='fulfilled'&&String(detail.value?.data?.id)===id ? detail.value.data.attributes : null;
  const results=[a,b].flatMap(x=>x.status==='fulfilled'&&Array.isArray(x.value.data)?x.value.data.filter(y=>y.attributes):[]);
  if(!attr&&!results.length)throw Error('Offizielle Statistik nicht verfügbar');
  return {attr,results,formComplete:a.status==='fulfilled'&&b.status==='fulfilled'};
 });
 const {attr,results,formComplete}=latest;
 const record=attr?.statistics?.careerRecord;
 const top=Array.isArray(record)?record.find(x=>String(x.tournamentCategoryID)==='1000'):null;
 const career={rank:finite(attr?.ranking), titles:finite(top?.winCount), nineDarters:finite(attr?.statistics?.nineDartCount)};
 const form=summarizeForm(results,id,cutoff);
 let metrics=null, sample=null;
 for(const match of form.slice(0,2)){
   try{
    const stat=await memo('timeline:'+match.id,()=>request(FIXTURE_API+match.id+'/timeline'));
    const fixture=stat.data?.attributes?.fixtureMeta;
    const values=match.home?fixture?.participant1Data:fixture?.participant2Data;
    if(!values||![values.threeDartAverage,values.score180,values.checkoutPercentage].some(x=>Number(x)>0))continue;
    metrics={average:finite(values.threeDartAverage),checkouts:finite(values.checkoutPercentage),maximums:finite(values.score180)};
    sample=match;break;
   }catch{}
 }
 return {career,form,formComplete,metrics,sample};
}

export async function fetchHeadToHead(left,right,cutoff){
 const a=String(left??''), b=String(right??'');
 if(!/^\d+$/.test(a)||!/^\d+$/.test(b)||a===b)return null;
 const pair=[a,b].sort();
 const recent=await memo('duels:'+pair.join(':'),async()=>{
  const results=await Promise.all([pair,[...pair].reverse()].map(([u,v])=>
    request(FIXTURE_API+'?filter=participant1ID:eq:'+u+'&filter=participant2ID:eq:'+v+'&filter=status:eq:Result&page.size=12')));
  return results.flatMap(r=>Array.isArray(r.data)?r.data.filter(x=>x.attributes):[]);
 });
 const form=summarizeForm(recent,a,cutoff);
 if(!form.length)return null;
 const wins=form.filter(x=>x.won).length;
 return {wins,losses:form.length-wins,count:form.length};
}
