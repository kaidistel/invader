import { rounds, resolveMatches, scoreTip, isOpen, validScore } from './core.mjs';
import {fetchPdcFixtures,reconcilePdc} from './pdc-feed.mjs?v=3';
import {playerIndex,normalizePlayer,portraitFor,countryName,estimateThrow,fetchPlayerStats,fetchHeadToHead} from './player-data.mjs?v=4';
const $ = s => document.querySelector(s);
const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent=text;
  if (cls) node.className=cls;
  return node;
};
const many = (tag, cls, ...children) => {const node=el(tag,undefined,cls);node.append(...children);return node;};
const tipName = (player, tag='span') => {
  const name=el(tag,player.nickname,'tip-name');
  if(player.identity_label && player.identity_label.toLocaleLowerCase('de')!==player.nickname.toLocaleLowerCase('de')){
    name.append(document.createTextNode(' '),el('small','('+player.identity_label+')','tip-identity'));
  }
  return name;
};
const button = (label, fn, cls='outline') => {const b=el('button',label,'button '+cls);b.type='button';b.addEventListener('click',fn);return b;};
const notify = msg => {$('#flash').textContent=msg;$('#flash').hidden=!msg;};
const dialog = $('#dialog');
const eventLogo=$('.event-mark img');
function showLogoFallback(){eventLogo.hidden=true;eventLogo.parentElement.classList.add('bad-logo');}
eventLogo.addEventListener('error',showLogoFallback);
if(eventLogo.complete&&!eventLogo.naturalWidth)showLogoFallback();
const cfg=window.NAEHEN_CONFIG;
const api = window.supabase && cfg?.supabaseUrl && window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey);
let roster=new Map(), latestOfficials=new Map(), officialOrder=new Map();
const rosterReady=fetch('./players.json?v=4').then(r=>r.ok?r.json():{}).then(d=>{roster=playerIndex(d);}).catch(()=>{});
let rawData=[], data=[], officialScores=new Map(), officialSignature='', pdcBusy=false, own=new Map(), rankings=[], rankSnapshot=null, profile=null, user=null, backend=false, active='matches', loadToken=0, afterLogin=null;
const dateFormat = options => new Intl.DateTimeFormat('de-DE',{...options,timeZone:'Europe/Berlin'});
const when = stamp => dateFormat({weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(stamp))+' Uhr';
const table = (name) => api.from('darts27_'+name);
const sessionStarted = (stamp, now=Date.now()) => !!stamp && Date.parse(stamp)<=now;
let deadlineTimer, paintedDeadlines='';
function refreshDeadlines(){
  const deadlines=[...new Set(data.filter(m=>m.starts_at).map(m=>Date.parse(m.starts_at)))].sort((a,b)=>a-b);
  const now=Date.now(), passed=deadlines.filter(time=>time<=now).join(',');
  if(passed!==paintedDeadlines){paintedDeadlines=passed;render();}
  const next=deadlines.find(time=>time>now);
  clearTimeout(deadlineTimer);
  if(next)deadlineTimer=setTimeout(refreshDeadlines,Math.min(next-now+20,2147483647));
}
const orderOf = m => {
  const official=officialOrder.get(m.id);
  return official && official.stamp===Date.parse(m.starts_at) ? official.position : (m.session_order ?? Number.MAX_SAFE_INTEGER);
};
const playingOrder = (a,b) => (Date.parse(a.starts_at)||Number.MAX_SAFE_INTEGER)-(Date.parse(b.starts_at)||Number.MAX_SAFE_INTEGER) || orderOf(a)-orderOf(b) || a.id-b.id;
const resolveDisplayMatches = rows => resolveMatches(rows).map(m=>{
  const position=orderOf(m);
  return Number.isSafeInteger(position)&&position!==Number.MAX_SAFE_INTEGER ? {...m, session_order:position} : m;
});

function drawBoard() {
  const board=$('#board'); const ns='http://www.w3.org/2000/svg';
  function draw(name,attrs,parent=board){
    const n=document.createElementNS(ns,name); for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);parent.append(n);return n;
  }
  const g=draw('g',{transform:'translate(296 220) rotate(-8)'});
  const circle=(r,fill,stroke,width=1)=>draw('circle',{r,fill,stroke,'stroke-width':width},g);
  circle(202,'#091b12','#8baf75',1);circle(192,'#102b1d','#a0b880',2);circle(162,'#153022','#71956c',1);
  const px=(r,a)=>[+(Math.cos(a)*r).toFixed(3),+(Math.sin(a)*r).toFixed(3)].join(' ');
  function wedge(lo,hi,a,b,fill){draw('path',{d:'M '+px(hi,a)+' A '+hi+' '+hi+' 0 0 1 '+px(hi,b)+' L '+px(lo,b)+' A '+lo+' '+lo+' 0 0 0 '+px(lo,a)+' Z',fill,stroke:'#8aa586','stroke-width':'.65'},g);}
  [20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5].forEach((n,i)=>{
    const a=-Math.PI/2+i*Math.PI/10,b=a+Math.PI/20,c=a-Math.PI/20;
    const neutral=i%2?'#627f58':'#173a28',color=i%2?'#527f43':'#c6eb64';
    [[15,81,neutral],[81,94,color],[94,145,neutral],[145,159,color]].forEach(([lo,hi,fill])=>wedge(lo,hi,c,b,fill));
    const label=draw('text',{x:Math.cos(a)*177,y:Math.sin(a)*177+5,'text-anchor':'middle',fill:'#e5edcc','font-size':16,'font-weight':800,'font-family':'Inter, sans-serif'},g);label.textContent=n;
  });
  circle(15,'#588942','#acc684'); circle(7,'#e1fc6f','#d3f780');
  draw('path',{d:'M302 221 L408 142 424 141 414 153 312 226Z',fill:'#e7f2ce',stroke:'#182c1b','stroke-width':2});
  draw('path',{d:'M408 142 L433 91 478 76 447 124 424 141 461 145 432 164 413 153Z',fill:'#defc69',stroke:'#182c1b','stroke-width':2});
}
function labelStatus(match){
  if(match.home_score!=null) return ['Endstand',''];
  const official=officialScores.get(match.id);
  if(official) return official.final ? ['Endstand PDC',''] : ['PDC LIVE','live'];
  if(isOpen(match)) return ['Tipp offen','open'];
  if(!match.starts_at) return ['Session offen',''];
  if(Date.parse(match.starts_at)<=Date.now()) return ['Gesperrt',''];
  return ['Paarung offen',''];
}
function openDialog(title,body){$('#dialog-title').textContent=title;$('#dialog-body').replaceChildren(body);if(!dialog.open)dialog.showModal();}
function showLogin(callback){
  if(!api){notify('Anmeldung gerade nicht verfügbar. Bitte lade die Seite neu.');return;}
  afterLogin=callback||null;
  openDialog('NÄHEN-Login',$('#login-template').content.cloneNode(true));
  const form=$('#login-form');
  dialog.addEventListener('close',()=>{if(!user)afterLogin=null;},{once:true});
  form.addEventListener('submit',async e=>{
    e.preventDefault();const controls=new FormData(form),msg=form.querySelector('.message'),submit=form.querySelector('button');
    submit.disabled=true;msg.textContent='Anmeldung läuft …';
    try {
      const {data:result,error}=await api.auth.signInWithPassword({email:String(controls.get('email')).trim(),password:String(controls.get('password'))});
      if(error) throw error;
      await refreshAll(result.user);
      const next=afterLogin;afterLogin=null;dialog.close();if(next)next();
    } catch {msg.textContent='Anmeldung nicht möglich. Prüfe deine NÄHEN-Zugangsdaten und deine Verbindung.';}
    finally {submit.disabled=false;}
  });
}
function stack(){return el('form',undefined,'stack');}
function formMessage(){const p=el('p',undefined,'message');p.setAttribute('aria-live','polite');return p;}
function join(cb){
  if(!user){showLogin(()=>join(cb));return;}
  if(!backend){notify('Teilnahme aktuell nicht verfügbar.');return;}
  const form=stack(), input=el('input'), msg=formMessage(), submit=el('button','Profil speichern','button primary');
  input.required=true;input.minLength=2;input.maxLength=24;input.autocomplete='nickname';input.value=profile?.nickname || String(user.user_metadata?.username || '').slice(0,24);
  form.append(el('p','Deinen Spitznamen kannst du jederzeit ändern. Ein fester Erkennungsname bleibt daneben stehen, wenn einer hinterlegt ist. Deine Tipps bleiben bis zum jeweiligen Sessionstart privat.'),many('label','',document.createTextNode('Spitzname'),input),msg,submit);
  openDialog('Dein Tippspiel-Profil',form);
  form.addEventListener('submit',async e=>{
    e.preventDefault();const nickname=input.value.trim(),uid=user?.id;
    if(nickname.length<2){msg.textContent='Mindestens zwei Zeichen.';return;}
    submit.disabled=true;
    try{
      const payload={nickname};
      const result=profile ? await table('players').update(payload).eq('user_id',uid).select('nickname,identity_label').single()
        : await table('players').insert(payload).select('nickname,identity_label').single();
      if(result.error) throw result.error;
      if(user?.id!==uid)return;
      profile=result.data;dialog.close();notify('Dein Tippspiel-Profil ist gespeichert.');
      if(cb)cb(); render(); void refreshRanks(uid);
    }catch{msg.textContent='Profil konnte nicht gespeichert werden. Bitte versuch es erneut.';}
    finally{submit.disabled=false;}
  });
}
function tip(matchId){
  const match=data.find(m=>m.id===matchId);
  if(!match || !isOpen(match) || !backend){notify('Dieses Match ist aktuell nicht tippbar.');return;}
  if(!user){showLogin(()=>tip(matchId));return;}if(!profile){join(()=>tip(matchId));return;}
  const previous=own.get(matchId), form=stack(),fields=el('div',undefined,'score-columns'), msg=formMessage();
  function scoreSelect(name, val){
    const select=el('select');select.required=true;select.setAttribute('aria-label',name);
    const empty=new Option('Sätze …','');empty.disabled=true;select.append(empty);
    for(let i=0;i<=match.sets_to_win;i++)select.add(new Option(String(i),String(i)));
    select.value=val==null?'':String(val);fields.append(many('label','',document.createTextNode(name),select));return select;
  }
  const a=scoreSelect(match.home,previous?.home_score),b=scoreSelect(match.away,previous?.away_score),submit=el('button','Tipp speichern','button primary');
  form.append(el('p','Wer zuerst '+match.sets_to_win+' Sätze holt, gewinnt. Tippfrist: '+when(match.starts_at)+'.'),fields,msg,submit);
  openDialog(previous?'Tipp ändern':'Match tippen',form);
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    const uid=user?.id;
    const home=Number(a.value),away=Number(b.value);
    if(!a.value||!b.value||!validScore(home,away,match.sets_to_win)){msg.textContent='Genau ein Spieler muss '+match.sets_to_win+' Sätze gewinnen.';return;}
    if(!isOpen(match)){msg.textContent='Die Tippfrist ist abgelaufen.';return;}
    submit.disabled=true;
    try {
      const scores={home_score:home,away_score:away};
      const result=previous ? await table('tips').update(scores).eq('user_id',uid).eq('match_id',matchId).select('match_id,home_score,away_score').single()
        : await table('tips').insert({match_id:matchId,...scores}).select('match_id,home_score,away_score').single();
      if(result.error) throw result.error;
      if(user?.id!==uid)return;
      own.set(matchId,result.data);dialog.close();notify('Tipp gespeichert: '+match.home+' '+home+':'+away+' '+match.away+'.');render();
      document.querySelector('[data-tip="'+matchId+'"]')?.focus();
    } catch(error) {
      msg.textContent=error?.code==='23514'?'Die Tippfrist ist abgelaufen oder das Ergebnis ist ungültig.':'Tipp konnte nicht gespeichert werden. Bitte aktualisieren und nochmal versuchen.';
    } finally {submit.disabled=false;}
  });
}
const lookup = name => roster.get(normalizePlayer(name));
function avatar(player){
  const name=player?.name||'';
  const picture=portraitFor(player), initials=name.split(/\s+/).slice(0,2).map(p=>p[0]||'').join('').toUpperCase()||'–';
  const node=el('span',picture?undefined:initials,'player-avatar');
  if(picture){
    const tile=el('span',undefined,'portrait-tile');
    tile.style.setProperty('--portrait-image','url("'+picture.url+'")');
    tile.style.setProperty('--portrait-x', (picture.column*100/3)+'%');
    tile.style.setProperty('--portrait-y', (picture.row*100/3)+'%');
    tile.dataset.portrait=player.id;
    tile.setAttribute('aria-hidden','true');
    node.append(tile);
  }
  if(player?.country){
    const flag=el('img',undefined,'player-flag');flag.width=19;flag.height=14;
    flag.alt=countryName(player.country);flag.title=flag.alt;flag.src='./art/flags/'+player.country.toLowerCase()+'.svg';node.append(flag);
  }
  return node;
}
function playerLabel(name){
  const profile=lookup(name);
  return many('span','name',...(profile?[avatar(profile)]:[]),el('span',name));
}
function rosterView(){
  const q=$('#player-query').value.trim().toLocaleLowerCase('de');
  const items=[...roster.values()].filter(p=>[p.name,p.nickname,countryName(p.country)].some(v=>(v||'').toLocaleLowerCase('de').includes(q)))
    .sort((a,b)=>a.name.localeCompare(b.name,'de'));
  return many('div','',el('p',items.length+' von '+roster.size+' Spielern','roster-summary'),many('div','roster-grid',
    ...items.map(p=>many('article','roster-card',avatar(p),el('strong',p.name),el('small',countryName(p.country))))));
}
const statNumber=new Intl.NumberFormat('de-DE',{maximumFractionDigits:2});
const number=(n,suffix='')=>n!=null?statNumber.format(n)+suffix:'–';
function statLine(name,left,right){return many('div','stat-row',el('b',left),el('span',name),el('b',right));}
function lastSample(a){return a?.sample?[a.sample.date,a.sample.opponent?'gegen '+a.sample.opponent:''].filter(Boolean).join(' '):'keine Satz- oder Legstatistik';}
function detailPlayer(name){
  const p=lookup(name);
  return many('div','detail-player',avatar(p),el('strong',name||'Paarung offen'),el('small',p?countryName(p.country):'Noch offen'));
}
function openMatch(matchId){
  const m=data.find(x=>x.id===matchId);if(!m)return;
  const left=lookup(m.home),right=lookup(m.away),estimate=estimateThrow(m,latestOfficials.get(m.id));
  const whenBox=many('div','detail-times',
    many('div','',el('span',estimate?.confirmed?'Anwurf laut PDC':'Voraussichtlicher Anwurf'),el('strong',estimate?(estimate.confirmed?'':'ca. ')+when(estimate.stamp):'Noch nicht einzeln bestätigt')),
    many('div','',el('span','Tippfrist · Sessionstart'),el('strong',m.starts_at?when(m.starts_at):'Noch offen')));
  const duel=many('div','detail-duel',detailPlayer(m.home),el('span','VS','versus'),detailPlayer(m.away));
  const score=el('p',m.home_score==null?'Best of '+(m.sets_to_win*2-1)+' Sätze':('Endstand '+m.home_score+':'+m.away_score),'detail-note');
  const ownTip=own.get(m.id);if(ownTip)score.append(document.createTextNode(' · Dein Tipp '+ownTip.home_score+':'+ownTip.away_score));
  const stats=el('div',undefined,'detail-stats');
  const state=el('p','PDC-Form und Matchstatistiken werden geladen …','detail-note');state.setAttribute('role','status');
  const sources=many('p','detail-note',document.createTextNode('Quelle: '));
  const link=el('a','PDC Match Centre ↗');link.href='https://www.pdc.tv/live-scores';link.target='_blank';link.rel='noopener noreferrer';sources.append(link);
  const layer=many('div','match-detail',duel,whenBox,score,
    ...(isOpen(m)&&backend?[button(ownTip?'Tipp ändern':'Match tippen',()=>tip(m.id),'primary')]:[]),
    el('h3','Zahlen fürs Duell'),stats,state,sources);
  openDialog(rounds[m.round_no-1]+' · Match '+m.id,layer);
  const rank=p=>p?.rank!=null?'#'+p.rank:p?.rank===null?'Ohne Rang':'–';
  function paint(a,b,h2h=null){
    const pa={...left,...a?.career},pb={...right,...b?.career};
    const record = x=>x?.form?.length?x.form.filter(v=>v.won).length+' / '+x.form.length:'–';
    stats.replaceChildren(statLine('PDC-Weltrangliste',rank(pa),rank(pb)),
      statLine('Siege · letzte bis zu 5 Matches',record(a),record(b)),
      statLine('Senior-PDC-Titel',number(pa.titles),number(pb.titles)),
      statLine(h2h?'Direkte PDC-Duelle · letzte '+h2h.count:'Direkte PDC-Duelle',number(h2h?.wins),number(h2h?.losses)),
      statLine('3-Dart-Average',number(a?.metrics?.average),number(b?.metrics?.average)),
      statLine('Doppelquote',number(a?.metrics?.checkouts,'%'),number(b?.metrics?.checkouts,'%')),
      statLine('180er',number(a?.metrics?.maximums),number(b?.metrics?.maximums)));
  }
  paint(null,null);
  if(!left&&!right){state.textContent='Sobald die Paarung feststeht, erscheinen hier ihre PDC-Statistiken.';return;}
  const cutoff=Math.min(Date.now(),Date.parse(m.starts_at??'')||Date.now());
  void Promise.allSettled([fetchPlayerStats(left?.id,cutoff),fetchPlayerStats(right?.id,cutoff),fetchHeadToHead(left?.id,right?.id,cutoff)]).then(([a,b,h2h])=>{
    if(!layer.isConnected)return;
    const av=a.status==='fulfilled'?a.value:null,bv=b.status==='fulfilled'?b.value:null;
    paint(av,bv,h2h.status==='fulfilled'?h2h.value:null);
    if(!av&&!bv){state.textContent='Aktuelle Formdaten nicht verfügbar; Rang und Titel sind der gespeicherte PDC-Stand.';return;}
    state.textContent='Average, Doppelquote und 180er: jüngstes verfügbares PDC-Match vor der Session. '+(left?.name||'Spieler 1')+': '+lastSample(av)+' · '+(right?.name||'Spieler 2')+': '+lastSample(bv)+'.';
  });
}
function matchCard(match) {
  const [label,style]=labelStatus(match), personal=own.get(match.id), points=scoreTip(personal,match), done=match.home_score!=null, official=officialScores.get(match.id), result=done||official;
  const meta=many('div','match-meta',el('span',rounds[match.round_no-1]),el('span',label,'chip '+style));
  const players=el('div',undefined,'vs scoregrid'+(personal?' has-tip':'')+(result?' has-result':''));
  if(personal||result){
    players.append(el('span','Spieler','col-title'));
    if(personal) players.append(el('span','Dein Tipp','col-title tip-title'));
    if(result) players.append(el('span',done||official.final?'Endstand':'Live','col-title'));
  }
  [['home','away'],['away','home']].forEach(([k,other])=>{
    players.append(playerLabel(match[k] || (match[k+'_from'] ? 'Sieger Match '+match[k+'_from'] : 'Spieler offen')));
    if(personal) players.append(el('b',personal[k+'_score'],'score pick-score'));
    if(result) {const n=done?match[k+'_score']:official[k];players.append(el('b',n,'score'+(done&&n>match[other+'_score']?' win':'')));}
  });
  const foot=el('div',undefined,'match-foot');
  foot.append(el('span',personal ? (points===null?'✓ Tipp gespeichert':points+' Punkte') : 'Wer zuerst '+match.sets_to_win+' Sätze holt'));
  const details=button('Details',()=>openMatch(match.id));
  details.setAttribute('aria-label','Details: '+(match.home||'Match '+match.id)+' gegen '+(match.away||'offen'));
  const actions=many('div','match-actions',details);
  if(isOpen(match) && backend && !official){const b=button(personal?'Ändern':'Tippen',()=>tip(match.id),personal?'outline':'primary');b.dataset.tip=match.id;b.setAttribute('aria-label',(personal?'Tipp ändern: ':'Tippen: ')+match.home+' gegen '+match.away);actions.append(b);}foot.append(actions);
  const card=many('article','match',meta,players,foot);card.dataset.match=match.id;return card;
}
async function openSessionTips(stamp){
  if(!sessionStarted(stamp)||!backend)return;
  if(!user){showLogin(()=>void openSessionTips(stamp));return;}
  const uid=user.id, session=data.filter(m=>m.starts_at&&Date.parse(m.starts_at)===Date.parse(stamp)).sort(playingOrder);
  if(!session.length)return;
  const content=el('div',undefined,'session-tips'), status=el('p','Tipps werden geladen …','detail-note');
  status.setAttribute('role','status');
  content.append(status);
  openDialog('Session-Tipps · '+when(stamp),content);
  try{
    const rows=[];
    for(let offset=0;;offset+=250){
      const result=await table('tips').select('match_id,home_score,away_score,player:darts27_players(nickname,identity_label)')
        .in('match_id',session.map(m=>m.id)).order('match_id').order('user_id').range(offset,offset+249);
      if(result.error)throw result.error;
      if(!dialog.open||!content.isConnected||user?.id!==uid)return;
      rows.push(...result.data);
      if(result.data.length<250)break;
    }
    const sections=session.map(m=>{
      const picks=rows.filter(t=>t.match_id===m.id&&typeof t.player?.nickname==='string')
        .sort((a,b)=>a.player.nickname.localeCompare(b.player.nickname,'de'));
      const label=el('h3',(m.home||'Spieler 1')+' – '+(m.away||'Spieler 2'));
      return many('section','session-tip-match',label,
        picks.length ? many('ul','session-tip-list',...picks.map(t=>many('li','',tipName(t.player),el('b',t.home_score+':'+t.away_score))))
          : el('p','Keine Tipps abgegeben.','detail-note'));
    });
    content.replaceChildren(el('p','Satzstände in der Reihenfolge der angezeigten Spieler.','detail-note'),...sections);
  }catch{
    if(dialog.open&&content.isConnected&&user?.id===uid){
      status.textContent='Tipps konnten nicht geladen werden.';
      content.append(button('Erneut versuchen',()=>void openSessionTips(stamp)));
    }
  }
}

function listMatches(rows) {
  if(!rows.length)return el('p',active==='mine'?'Hier erscheinen deine gespeicherten Tipps.':'Für diese Auswahl gibt es gerade keine Matches.','empty');
  const fragment=document.createDocumentFragment(), roundGroups=new Map(), revealed=new Set();
  for(const match of [...rows].sort((a,b)=>a.round_no-b.round_no || playingOrder(a,b))){
    const number=match.round_no;
    if(!roundGroups.has(number))roundGroups.set(number,new Map());
    const sessions=roundGroups.get(number);
    const key=match.starts_at ? new Date(match.starts_at).toISOString() : '';
    if(!sessions.has(key))sessions.set(key,[]);
    sessions.get(key).push(match);
  }
  for(const [number,sessions] of roundGroups){
    const heading=el('h3',rounds[number-1],'round-heading');
    const section=many('section','round-group',heading);
    heading.id='round-'+number;
    section.setAttribute('aria-labelledby',heading.id);
    for(const [key,items] of sessions){
      const label=key?when(key):'Session noch offen';
      const title=many('div','session-title',el('strong',label),el('span',items.length+' Match'+(items.length===1?'':'es')+(key?' · deutsche Zeit':'')));
      if(backend&&sessionStarted(items[0].starts_at)&&!revealed.has(key)){
        revealed.add(key);
        const reveal=button('Alle Tipps',()=>void openSessionTips(key),'outline session-tip-button');
        reveal.setAttribute('aria-label','Alle Tipps: '+label);
        title.append(reveal);
      }
      section.append(many('section','session',title,many('div','matches',...items.map(matchCard))));
    }
    fragment.append(section);
  }
  return fragment;
}
function renderRanks(target){
  const m=rankSnapshot?.latest;
  const marker=m?.home&&m?.away
    ? many('p','standings-result',el('span','Letztes gewertetes Spiel'),el('strong',m.home+' '+m.home_score+':'+m.away_score+' '+m.away))
    : rankSnapshot&&!m ? el('p',rankSnapshot.resultsUnavailable?'Wertungsstand gerade nicht verfügbar.':'Noch kein Spiel gewertet.','standings-result') : null;
  target.replaceChildren(...(marker?[marker]:[]),listRanks());
}
function listRanks(){
  if(!rankings.length)return el('p','Noch niemand ist in die Rangliste eingestiegen.','empty');
  const head=many('thead','',many('tr','',...['Platz','Name','Exakt','Punkte'].map(x=>el('th',x))));
  let prev=null, rank=0;
  const sorted=[...rankings].sort((a,b)=>b.points-a.points||b.exact-a.exact||a.nickname.localeCompare(b.nickname,'de'));
  const body=many('tbody','',...sorted.map((r,i)=>{
    const key=r.points+':'+r.exact;if(key!==prev){rank=i+1;prev=key;}
    return many('tr',r.user_id===user?.id?'you':'',el('td',rank),tipName(r,'td'),el('td',r.exact),el('td',r.points));
  }));
  return many('table','standings',head,body);
}
function render(){
  const target=$('#content');target.setAttribute('aria-busy','false');
  $('#filters').hidden=active!=='matches';
  $('#player-filters').hidden=active!=='players';
  $('#view-heading').textContent={matches:'Spielplan',mine:'Meine Tipps',standings:'Rangliste',players:'Spieler'}[active];
  for(const b of document.querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',String(b.dataset.tab===active));
  $('#auth-button').textContent=user?'Abmelden':'Anmelden';
  $('#player-title').replaceChildren(profile?tipName(profile):document.createTextNode(user?'Profil einrichten':'Dein NÄHEN-Login'));
  $('#player-info').textContent=profile ? (own.size===1?'1 gespeicherter Tipp':own.size+' gespeicherte Tipps') : 'Mit deinem bestehenden Konto tippen. Kein neues Passwort, keine Einsätze.';
  $('#player-button').textContent=profile?'Spitzname ändern':user?'Teilnehmen':'Einloggen';
  const next=[...data].sort(playingOrder).find(x=>x.starts_at&&Date.parse(x.starts_at)>Date.now());
  $('#next-title').textContent=next?when(next.starts_at):'TBA';
  $('#next-info').textContent=next?rounds[next.round_no-1]+' · deutsche Zeit':'Noch keine weitere Startzeit bestätigt.';
  if(active==='players'){target.replaceChildren(rosterView());return;}
  if(active!=='matches' && (!user || !backend)){
    target.replaceChildren(many('div','empty',el('p',!backend?'Dieser Bereich ist gerade nicht verbunden.':'Melde dich mit deinem NÄHEN-Konto an.'),...(!user&&backend?[button('Anmelden',()=>showLogin())]:[])));return;
  }
  if(active==='standings'){renderRanks(target);return;}
  const state=$('#state').value, now=Date.now();
  const rows=active==='mine' ? data.filter(row=>own.has(row.id)) : data.filter(row=>
    (state==='all' || (state==='closed'?sessionStarted(row.starts_at,now):state==='finished'?row.home_score!=null || officialScores.get(row.id)?.final:row.home_score==null && !officialScores.get(row.id)?.final)));
  target.replaceChildren(listMatches(rows));
}
const confirmedMatchSignature=rows=>JSON.stringify(rows.filter(m=>m.home_score!=null&&m.away_score!=null)
  .map(m=>[m.id,m.starts_at,m.session_order,m.home_score,m.away_score]));
async function readRankSnapshot(){
  const scoreRows=()=>table('matches').select('id,round_no,slot,starts_at,session_order,home_seed,away_seed,home_from,away_from,home_score,away_score').order('id');
  const startedAt=new Date().toISOString();
  const before=await scoreRows();
  const rank=await table('standings').select('user_id,nickname,points,exact,identity_label');
  if(rank.error)return rank;
  const after=await scoreRows();
  if(before.error||after.error||before.data.length!==127||after.data.length!==127)
    return {data:{standings:rank.data,latest:null,checked_at:startedAt,resultsUnavailable:true}};
  // Don't label a new result as included if it arrived while the ranks were loading.
  if(confirmedMatchSignature(before.data)!==confirmedMatchSignature(after.data))
    return {data:null};
  const checkedAt=new Date();
  const latest=resolveMatches(before.data).filter(m=>m.starts_at&&Date.parse(m.starts_at)<=checkedAt.getTime()
    &&m.home_score!=null&&m.away_score!=null&&m.home&&m.away).sort(playingOrder).at(-1)??null;
  return {data:{standings:rank.data,latest,checked_at:startedAt}};
}
function applyRanks(snapshot){
  if(!Array.isArray(snapshot?.standings))return;
  if(rankSnapshot && Date.parse(snapshot.checked_at)<Date.parse(rankSnapshot.checked_at))return;
  rankSnapshot=snapshot;rankings=snapshot.standings;
}
async function refreshRanks(uid){
  if(!api||!uid||!backend)return;
  try {const r=await readRankSnapshot();if(!r.error&&user?.id===uid){applyRanks(r.data); if(active==='standings'&&!dialog.open)render();}} catch {}
}
async function refreshAll(explicit){
  const token=++loadToken;
  await rosterReady;
  let nextUser=explicit, fixtureRows=null, boardOk=false, p=null, saved=[], boardRanks=null;
  if(api){
    if(nextUser===undefined) {try{const result=await api.auth.getSession();nextUser=result.data?.session?.user||null;}catch{nextUser=null;}}
    try {
      const r=await table('matches').select('*').order('id');
      if(!r.error&&r.data.length===127){fixtureRows=r.data;boardOk=true;}
      if(boardOk&&nextUser){
        const id=nextUser.id, result=await Promise.all([
          table('players').select('nickname,identity_label').eq('user_id',id).maybeSingle(),
          table('tips').select('match_id,home_score,away_score').eq('user_id',id),
          readRankSnapshot()
        ]);
        if(result.some(q=>q.error)) throw Error('account data');
        p=result[0].data;saved=result[1].data;boardRanks=result[2].data;
      }
    }catch{boardOk=false;}
  }
  if(!fixtureRows){try{const r=await fetch('./fixtures.json?v=7');fixtureRows=r.ok?await r.json():[];}catch{fixtureRows=[];}}
  if(token!==loadToken)return;
  if(user?.id!==nextUser?.id){rankSnapshot=null;rankings=[];}
  user=nextUser||null;profile=p;own=new Map(saved.map(x=>[x.match_id,x]));applyRanks(boardRanks);backend=boardOk;rawData=fixtureRows;data=resolveDisplayMatches(fixtureRows);
  if(!backend)notify('Spielplan-Vorschau · Ergebnisse können vom aktuellen Stand abweichen. Tipps und Rangliste sind noch nicht verbunden.');
  else notify('');
  render();refreshDeadlines();
}
drawBoard();
$('#player-query').addEventListener('input',()=>{if(active==='players')$('#content').replaceChildren(rosterView());});
$('#state').addEventListener('change',render);
for(const b of document.querySelectorAll('[data-tab]')) b.addEventListener('click',()=>{active=b.dataset.tab;render();if(active==='standings')void refreshRanks(user?.id);});
$('#close').addEventListener('click',()=>dialog.close());
$('#refresh').addEventListener('click',async()=>{const b=$('#refresh');b.disabled=true;try{await refreshAll();await refreshPdc();}finally{b.disabled=false;}});
$('#player-button').addEventListener('click',()=>user?join():showLogin());
$('#auth-button').addEventListener('click',async()=>{if(!user){showLogin();return;}const r=await api.auth.signOut({scope:'local'});if(r.error)notify('Abmelden fehlgeschlagen.');else{if(dialog.open)dialog.close();await refreshAll(null);}});
if(api)api.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'&&user){setTimeout(()=>{if(dialog.open)dialog.close();void refreshAll(null);},0);}if(event==='SIGNED_IN'&&session?.user.id!==user?.id&&!dialog.open)setTimeout(()=>void refreshAll(session.user),0);});
async function refreshPdc(){
  const stamp=Date.now();
  if(pdcBusy||document.hidden||dialog.open||stamp<Date.UTC(2026,11,11)||stamp>=Date.UTC(2027,0,5))return;
  pdcBusy=true;
  if(active==='standings')void refreshRanks(user?.id);
  try {
    const feed=await fetchPdcFixtures();
    if(backend){
      const db=await table('matches').select('*').order('id');
      if(!db.error&&db.data.length===127){rawData=db.data;data=resolveDisplayMatches(rawData);refreshDeadlines();}
    }
    const result=reconcilePdc(rawData,feed);
    const stamps=new Map(rawData.map(m=>[m.id,Date.parse(m.starts_at)]));
    for(const [id,position] of result.order){
      if(Number.isFinite(stamps.get(id)))officialOrder.set(id,{stamp:stamps.get(id),position});
    }
    data=resolveDisplayMatches(rawData);
    const next=JSON.stringify([rawData.map(x=>[x.starts_at,x.session_order,x.home_score,x.away_score]),[...result.live],[...officialOrder]]);
    officialScores=result.live;
    const sourceById=new Map(feed.map(x=>[x.id,x.attributes]));
    latestOfficials=new Map([...result.byId].map(([key,id])=>[key,sourceById.get(id)]));
    $('#feed-status').textContent='PDC abgeglichen · '+dateFormat({hour:'2-digit',minute:'2-digit'}).format(new Date())+' Uhr';
    if(next!==officialSignature && !dialog.open){
      officialSignature=next;
      const focus=document.activeElement?.dataset.tip;
      render();
      if(focus) document.querySelector('[data-tip="'+focus+'"]')?.focus({preventScroll:true});
    }
  }catch {
    $('#feed-status').textContent='PDC gerade nicht erreichbar · letzter gespeicherter Stand';
  }finally{pdcBusy=false;}
}
refreshAll().then(refreshPdc);
setInterval(refreshPdc,55000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){refreshDeadlines();void refreshPdc();}});
