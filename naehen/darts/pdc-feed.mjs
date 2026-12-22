import {resolveMatches,validScore} from './core.mjs';
export const PDC_FEED = 'https://fixtures.darts.web.gc.pdcservices.co.uk/v2/?filter=tournamentID:eq:10873&page.size=128';
const stages = new Map([['2',1],['3',2],['4',3],['5',4],['6',5],['7',6],['8',7]]);
const liveNames = new Set(['live','inprogress','inplay','started','playing','ongoing']);
const clean = value => String(value??'').normalize('NFD').toLowerCase().replace(/[^a-z]/g,'');
const aliases = new Map([['rudiestaden','rudivanstaden'],['rudievanstaden','rudivanstaden'],['kamcheng','kamwengcheng'],['davidpijl','davidfidler'],['stefkusters','stefkosters'],['richieedhouse','ritchieedhouse']]);
const norm = value => aliases.get(clean(value))??clean(value);
const pname = p => [p?.firstName,p?.lastName].filter(Boolean).join(' ');
const pairKey = (r,a,b) => [r,...[norm(a),norm(b)].sort()].join(':');
const asScore = n => Number.isInteger(n) && n>=0 && n<=7 ? n : null;
const looksDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d);
const looksTime = t => /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(t);
const expected = new Map();
const add=(r,d,h,count)=>expected.set(r+':'+d+'T'+h+':00Z',count);
for(const day of [20,21,22,23])for(const h of ['12:30','19:00'])add(2,'2026-12-'+day,h,4);
for(const day of [27,28])for(const h of ['12:30','19:00'])add(3,'2026-12-'+day,h,3);
add(3,'2026-12-29','12:30',3);add(3,'2026-12-29','19:00',1);
add(4,'2026-12-29','19:00',2);
for(const h of ['12:30','19:00']){add(4,'2026-12-30',h,3);add(5,'2027-01-01',h,2);}
add(6,'2027-01-02','19:30',2);add(7,'2027-01-03','20:00',1);
function sessionAt(a,r){
  const day=a.startDate,time=a.startTime;
  if(!looksDate(day)||!looksTime(time)||time<'12:00:00')return null;
  const h=r===7?'20:00':r===6?'19:30':time>='18:00:00'?'19:00':'12:30';
  const date=day+'T'+h+':00Z';
  return expected.has(r+':'+date)?date:null;
}
export async function fetchPdcFixtures(fetcher=fetch){
  const res=await fetcher(PDC_FEED,{signal:AbortSignal.timeout(10000),cache:'no-cache',headers:{accept:'application/json'}});
  if(!res.ok)throw Error('PDC-Quelle HTTP '+res.status);
  const x=await res.json();
  if(!Array.isArray(x.data)|| x.data.length!==127 || x.meta?.totalCount!==127 ||
     new Set(x.data.map(v=>v.id)).size!==127 ||
     x.data.some(v=>v.type!=='fixture'||String(v.attributes?.tournamentID)!=='10873'||!stages.has(String(v.attributes?.tournamentStageID))))throw Error('Unerwartetes PDC-Turnierformat');
  return x.data;
}
export function reconcilePdc(rows, fixtures, now=Date.now()){
  const work=rows.map(x=>({...x})), reverse=new Map(), buckets=new Map(), roundCount=new Map(),
        validatedRounds=new Set(), byId=new Map(), live=new Map(), patches=new Map(), review=[];
  const setPatch=(m,change)=>{
    Object.assign(m,change);
    patches.set(m.id,{...patches.get(m.id),...change});
  };
  for(const entry of fixtures){
    const a=entry.attributes, r=stages.get(String(a.tournamentStageID));
    if(String(a.tournamentID)!=='10873'||!r)continue;
    const home=pname(a.participant1),away=pname(a.participant2),stamp=sessionAt(a,r);
    if(home&&away&&norm(home)!==norm(away)){
      const key=pairKey(r,home,away);
      reverse.set(key,reverse.has(key)?null:{a,home,away,stamp,id:entry.id});
    }
    roundCount.set(r,(roundCount.get(r)||0)+1);
    if(stamp){
      const k=r+':'+stamp;
      if(!buckets.has(k))buckets.set(k,[]);
      buckets.get(k).push(entry);
    }
  }
  for(const round of [2,3,4,5,6,7]){
    const groups=[...expected].filter(([key])=>key.startsWith(round+':'));
    const target=groups.reduce((n,[,size])=>n+size,0);
    if(roundCount.get(round)===target && groups.every(([k,size])=>buckets.get(k)?.length===size))validatedRounds.add(round);
  }
  for(let round=1;round<=7;round++){
    for(const m of resolveMatches(work).filter(x=>x.round_no===round)){
      if(!m.home||!m.away)continue;
      const feed=reverse.get(pairKey(round,m.home,m.away));
      if(!feed)continue;
      const {a,home,stamp,id}=feed, dataRow=work.find(x=>x.id===m.id), swap=norm(home)!==norm(m.home);
      byId.set(m.id,id);
      const h=asScore(swap?a.participant2Score:a.participant1Score), v=asScore(swap?a.participant1Score:a.participant2Score);
      const homeId=swap?a.participant2ID:a.participant1ID,awayId=swap?a.participant1ID:a.participant2ID;
      const status=clean(a.status), final=status==='result'&&validScore(h,v,m.sets_to_win)&&
        homeId!=null&&awayId!=null&&String(a.winnerParticipantID??'')===String(h>v?homeId:awayId);
      // A bulk appointment placeholder isn't a session. Only use the timings
      // when the official feed has distributed the whole round across the announced slots.
      if(!m.starts_at&&stamp&&(validatedRounds.has(round)||final&&Date.parse(stamp)<=now)){
        setPatch(dataRow,{starts_at:stamp}); // no fabricated sequence within the session
      }
      if(final){
        if(!dataRow.starts_at||Date.parse(dataRow.starts_at)>now)continue;
        if(m.home_score==null){live.set(m.id,{home:h,away:v,final:true});setPatch(dataRow,{home_score:h,away_score:v});}
        else if(m.home_score!==h||m.away_score!==v)review.push(m.id);
      }else if((liveNames.has(status)||(status==='fixture'&&h!==null&&v!==null&&Math.max(h,v)>0)) &&
        m.home_score==null&&h!==null&&v!==null&&Math.max(h,v)<=m.sets_to_win&&
        dataRow.starts_at&&Date.parse(dataRow.starts_at)<=now){
        live.set(m.id,{home:h,away:v,final:false});
      }
    }
  }
  // Only rank a complete, matched session with distinct official match times.
  // The session deadline stays untouched; startTime only establishes sequence.
  const order=new Map(), byFixtureId=new Map([...byId].map(([id,fid])=>[fid,id]));
  const sessionKeys=new Set([...expected.keys()].map(k=>k.slice(k.indexOf(':')+1)));
  const workById=new Map(work.map(m=>[m.id,m]));
  for(const stamp of sessionKeys){
    const groups=[...expected].filter(([k])=>k.endsWith(':'+stamp));
    if(!groups.every(([k,count])=>buckets.get(k)?.length===count))continue;
    const entries=groups.flatMap(([k])=>buckets.get(k));
    if(new Set(entries.map(e=>e.attributes.startTime)).size!==entries.length)continue;
    const matched=entries.map(e=>({m:workById.get(byFixtureId.get(e.id)),time:e.attributes.startTime}));
    if(matched.some(({m})=>!m||Date.parse(m.starts_at)!==Date.parse(stamp)) ||
       new Set(matched.map(({m})=>m.id)).size!==matched.length)continue;
    matched.sort((a,b)=>a.time.localeCompare(b.time));
    matched.forEach(({m},i)=>{
      const position=i+1;
      order.set(m.id,position);
      if(m.session_order!==position)setPatch(m,{session_order:position});
    });
  }
  return {patches,live,byId,review,order};
}
