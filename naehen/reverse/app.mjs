import {DAY,money,iso,shift,dateOf,stamp,flag,countryName,resolveDestination,candidateAirports,normalize,itinerary,prepend,uniqueRoutes,batches,queryURL} from './core.mjs';
const $=s=>document.querySelector(s),el=(tag,cls,txt)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(txt!=null)x.textContent=txt;return x;};
let airports=[],byCode=new Map(),mode='explore',controller=null,ctx=null,routes=[],checked=new Set(),pending=[],countryFilter='',returnMode=false;
const cache=new Map(),fmt=(s)=>s?new Intl.DateTimeFormat('de-DE',{day:'2-digit',month:'2-digit'}).format(new Date(s.slice(0,10)+'T12:00:00'))+' · '+s.slice(11,16):'Uhrzeit nicht verfügbar';
const localDate=()=>new Date().toLocaleDateString('sv-SE');
const status=t=>$('#status').textContent=t;
const codes=()=>[...new Set($('#home').value.toUpperCase().split(/[\s,;]+/).filter(Boolean))];
const airportName=c=>byCode.get(c)?.[1]||c;
const monthAhead=shift(localDate(),31);$('#start').value=shift(localDate(),3);$('#end').value=monthAhead;$('#start').min=localDate();$('#end').min=localDate();
$('#destination').value='Sri Lanka';const modes={explore:'Vergleiche ausgewählte Abflugorte weltweit zum selben Ziel.',connect:'Finde getrennte Tickets von deinen Heimatflughäfen über preiswerte Gateways.',deep:'Prüfe zusätzlich einen zweiten Gateway für längere, potenziell günstigere Kombinationen.'};
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{if(controller)return;mode=b.dataset.mode;returnMode=false;document.querySelectorAll('[data-mode]').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b))});$('#connect-fields').hidden=mode==='explore';$('#mode-note').textContent=modes[mode];});
function updateDestination(){let q=$('#destination').value.trim().toLowerCase();const found=resolveDestination(q,airports);$('#resolved').textContent=found.length?'Ziel: '+found.map(a=>a[0]+' '+a[1]).join(' · '):'Wähle einen Flughafen, eine Stadt oder ein Land';const l=$('#destination-list');l.replaceChildren();if(q.length<2)return;const countries=[...new Set(airports.map(a=>a[2]))].filter(c=>countryName(c).toLowerCase().includes(q)).slice(0,10);for(const c of countries){let o=el('option');o.value=countryName(c);l.append(o)}
for(const a of airports.filter(a=>(a[0]+' '+a[1]+' '+a[6]).toLowerCase().includes(q)).sort((a,b)=>(a[5]==='l'?0:1)-(b[5]==='l'?0:1)).slice(0,30)){let o=el('option');o.value=a[0]+' – '+a[1];l.append(o)}}
$('#destination').addEventListener('input',updateDestination);
function busy(on){$('#submit').disabled=on;$('#cancel').hidden=!on;$('#more').hidden=on||!pending.length||mode!=='explore';$('#return-search').hidden=on||!ctx||ctx.mode==='explore'||returnMode;$('#return-dates').hidden=$('#return-search').hidden;document.querySelectorAll('[data-mode]').forEach(b=>b.disabled=on);$('#progress').hidden=!on;}
function progress(done,total){$('#progress-fill').style.width=Math.round(done/Math.max(1,total)*100)+'%'}
function params(){const target=resolveDestination($('#destination').value,airports),start=$('#start').value,end=$('#end').value,budget=Number($('#budget').value),home=codes();if(!target.length)throw Error('Bitte ein bekanntes Land, eine Stadt oder einen IATA-Code auswählen.');if(!iso(start)||!iso(end)||end<start||start<localDate()||Date.parse(end)-Date.parse(start)>31*DAY)throw Error('Bitte einen zukünftigen Suchzeitraum von maximal 31 Tagen eingeben.');if(!(budget>0&&budget<=100000))throw Error('Ungültiges Budget.');if(mode!=='explore'&&(!home.length||home.length>8||home.some(x=>!byCode.has(x))))throw Error('Bitte 1–8 gültige Heimatflughäfen eingeben.');return {target,start,end,budget,home,region:$('#region').value,direct:$('#direct').value==='direct',airline:$('#airline').value.trim(),hours:Number($('#stopover').value),mode};}
async function request(args,signal){const u=queryURL(args),hit=cache.get(u);if(hit&&Date.now()-hit.at<15*60000)return hit.value;const res=await fetch(u,{signal:AbortSignal.any([signal,AbortSignal.timeout(24000)])});if(!res.ok)throw Error('Flugquelle HTTP '+res.status);const value=await res.json();if(!Array.isArray(value.results))throw Error('Keine gültige Antwort');if(value.metadata?.completeness?.status!=='unfinished'){if(cache.size>120)cache.delete(cache.keys().next().value);cache.set(u,{at:Date.now(),value});}return value;}
async function searchBatch(origins,to,start,end,signal){const args={origins,destinations:[to],start,end,direct:ctx.direct};const data=await request(args,signal);if(data.metadata?.completeness?.status==='partial'||data.metadata?.completeness?.status==='unfinished')ctx.partial++;return normalize(data,{...args,max:ctx.budget,airline:ctx.airline});}
async function pool(tasks,signal,onUpdate){let next=0,done=0;async function worker(){while(!signal.aborted){const i=next++;if(i>=tasks.length)return;try{await tasks[i]()}catch(e){if(!signal.aborted){ctx.errors++;if(/429|503/.test(String(e)))ctx.rateLimited=true;}}finally{done++;onUpdate?.(done,tasks.length)}if(ctx.rateLimited)return;}}await Promise.all([worker(),worker()]);}
function add(r){routes=uniqueRoutes(routes.concat(r));render();}
function targetTasks(group,signal){return ctx.target.flatMap(t=>batches(group).map(origin=>async()=>{const r=await searchBatch(origin,t[0],ctx.start,ctx.end,signal);origin.forEach(x=>checked.add(x));add(r.map(l=>itinerary([l])));}));}
async function discover(signal,more=false){const group=pending.splice(0,ctx.target.length>1?12:24);if(!group.length)return;status('Suche günstige Abflugorte …');await pool(targetTasks(group,signal),signal,(n,total)=>{progress(n,total);status(checked.size+' Abflugorte geprüft · '+routes.length+' Ziel-Tickets gefunden · Suche läuft …');});}
async function connect(signal,deep){
 // Always include ordinary direct/connecting fares from home airports as benchmark.
 const home=ctx.home.filter(c=>!ctx.target.some(t=>t[0]===c));const directTasks=targetTasks(home,signal);
 // Only a bounded selection of gateway tickets is expanded (one cheap ticket per origin).
 const gateways=[...new Map(routes.filter(r=>!home.includes(r.legs[0].from)&&r.legs[0].dep).sort((a,b)=>b.price-a.price).map(r=>[r.legs[0].from,r])).values()].sort((a,b)=>a.price-b.price).slice(0,4);
 const combined=[];
 const tasks=gateways.flatMap(r=>batches(home).map(h=>async()=>{const date=r.legs[0].date,s=shift(date,-Math.ceil(ctx.hours/24)),earliest=s<ctx.start?ctx.start:s;if(earliest>date)return;
 const choices=h.filter(x=>x!==r.legs[0].from);if(!choices.length)return;const legs=await searchBatch(choices,r.legs[0].from,earliest,date,signal);for(const l of legs){const c=prepend(l,r,ctx.hours,ctx.budget);if(c)combined.push(c);}add(combined);}));
 status('Prüfe Zubringer und normale Verbindungen …');await pool([...directTasks,...tasks],signal,(n,total)=>progress(n,total));
 if(deep&&!signal.aborted&&!ctx.rateLimited){
  const firstGateway=gateways.slice(0,2);const middle=[];
  status('Deep Search: zweiter Zwischenstopp …');
  await pool(firstGateway.map(r=>async()=>{const next=r.legs[0],start=shift(next.date,-Math.ceil(ctx.hours/24)),earliest=start<ctx.start?ctx.start:start;
    const a=byCode.get(next.from);const candidates=candidateAirports(airports,[a],'world').map(x=>x[0]).filter(c=>!home.includes(c)&&c!==next.to).slice(0,4);
    for(const l of await searchBatch(candidates,next.from,earliest,next.date,signal)){const c=prepend(l,r,ctx.hours,ctx.budget);if(c)middle.push(c);}
  }),signal,(n,total)=>progress(n,total));
  const top=uniqueRoutes(middle).slice(0,3);
  await pool(top.flatMap(r=>batches(home).map(h=>async()=>{const date=r.legs[0].date,s=shift(date,-Math.ceil(ctx.hours/24)),earliest=s<ctx.start?ctx.start:s;
    const choices=h.filter(c=>c!==r.legs[0].from);if(!choices.length)return;for(const l of await searchBatch(choices,r.legs[0].from,earliest,date,signal)){const c=prepend(l,r,ctx.hours,ctx.budget);if(c)add([c]);}
  })),signal,(n,total)=>progress(n,total));
 }
 // Never present a standalone gateway ticket as a full journey.
 routes=routes.filter(r=>home.includes(r.legs[0].from));render();
}
function finish(aborted){let msg=aborted?'Suche gestoppt. ':'';msg+=routes.length+' passende '+(routes.length===1?'Verbindung':'Verbindungen')+' · '+checked.size+' Abflugorte geprüft.';
 if(ctx.errors||ctx.partial||ctx.rateLimited)msg+=' Einige Abfragen waren nicht vollständig ('+ctx.errors+' Fehler, '+ctx.partial+' teilweise).';
 if(!routes.length)msg+=' Keine passenden Preisdaten gefunden; das beweist nicht, dass es keine Flüge gibt.';
 if(ctx.mode==='explore'&&pending.length)msg+=' Weitere Abflugorte können geprüft werden.';
 status(msg);$('#more').hidden=!pending.length||ctx.mode!=='explore';}
async function run(more=false){
 if(controller||!airports.length)return;
 if(!more){try{ctx=params()}catch(e){status(e.message);return;}ctx.errors=ctx.partial=0;ctx.rateLimited=false;$('#return-start').value=shift(ctx.start,7);$('#return-end').value=shift(ctx.end,7);routes=[];checked=new Set();countryFilter='';returnMode=false;
 pending=candidateAirports(airports,ctx.target,ctx.region).map(a=>a[0]);render();}
 controller=new AbortController();const signal=controller.signal;busy(true);progress(0,1);
 try{await discover(signal,more);if(!signal.aborted&&ctx.mode!=='explore'&&!ctx.rateLimited)await connect(signal,ctx.mode==='deep');}
 catch(e){if(!signal.aborted){ctx.errors++;status('Suche konnte nicht abgeschlossen werden.');}}
 finally{if(ctx.mode!=='explore')routes=routes.filter(r=>ctx.home.includes(r.legs[0].from));render();finish(signal.aborted);controller=null;busy(false);}
}
$('#search-form').addEventListener('submit',e=>{e.preventDefault();run()});$('#cancel').onclick=()=>controller?.abort();$('#more').onclick=()=>run(true);
$('#return-search').onclick=async()=>{if(!ctx||controller)return;const previous=ctx,rs=$('#return-start').value,re=$('#return-end').value;if(!iso(rs)||!iso(re)||rs<localDate()||re<rs||Date.parse(re)-Date.parse(rs)>31*DAY){status('Bitte einen gültigen Rückflugzeitraum von maximal 31 Tagen eingeben.');return;}returnMode=true;routes=[];checked=new Set();countryFilter='';pending=[];ctx={...previous,start:rs,end:re,target:previous.home.map(c=>byCode.get(c)),mode:'explore',errors:0,partial:0,rateLimited:false};controller=new AbortController();const signal=controller.signal;busy(true);
 const origins=previous.target.map(x=>x[0]);status('Suche eigenständige Rückflüge …');try{await pool(ctx.target.map(t=>async()=>{const r=await searchBatch(origins,t[0],ctx.start,ctx.end,signal);origins.forEach(c=>checked.add(c));add(r.map(l=>itinerary([l])));}),signal,(n,total)=>progress(n,total));}finally{finish(signal.aborted);controller=null;busy(false);$('#return-search').hidden=true;}};
function render(){
 const layer=$('#map-layer');layer.replaceChildren();const svg=(name,attrs)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',name);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,v));return e;};
 const xy=c=>{const a=byCode.get(c);return a?[(a[4]+180)*1000/360,(90-a[3])*500/180]:null;};
 const shown=ctx?.mode==='explore'?routes:routes.filter(r=>ctx?.home.includes(r.legs[0].from));
 const countryMap=new Map();for(const r of shown){const code=byCode.get(r.legs[0].from)?.[2]||'XX';if(!countryMap.has(code)||r.price<countryMap.get(code))countryMap.set(code,r.price)}
 const rank=$('#country-rank');rank.replaceChildren();if(countryMap.size){const all=el('button','country'+(!countryFilter?' active':''));all.append(el('span','','🌐 Alle Länder'),el('b','',String(shown.length)));all.onclick=()=>{countryFilter='';render();};rank.append(all);for(const [c,p] of [...countryMap].sort((a,b)=>a[1]-b[1])){const b=el('button','country'+(countryFilter===c?' active':''));b.append(el('span','',flag(c)+' '+countryName(c)),el('b','',money(p)));b.onclick=()=>{countryFilter=c;render();};rank.append(b)}}
 for(const code of checked){const p=xy(code);if(p)layer.append(svg('circle',{cx:p[0],cy:p[1],r:3,fill:'#8399a2',opacity:.8}));}
 const best=shown.slice(0,20);best.forEach((r,i)=>{for(const l of r.legs){const a=xy(l.from),b=xy(l.to);if(!a||!b)continue;const color=i<5?'#52e2b1':i<12?'#f6cb80':'#ec916e';const d='M'+a.join(',')+' Q'+((a[0]+b[0])/2)+','+(Math.min(a[1],b[1])-Math.min(75,Math.abs(a[0]-b[0])*.25))+' '+b.join(',');layer.append(svg('path',{d,fill:'none',stroke:color,'stroke-width':1.4,opacity:.65}),svg('circle',{cx:a[0],cy:a[1],r:4,fill:color}));}});
 for(const t of ctx?.target||[]){const p=xy(t[0]);if(p)layer.append(svg('circle',{cx:p[0],cy:p[1],r:7,fill:'#e8ffff',stroke:'#52e2b1','stroke-width':3}));}
 $('#map-count').textContent=shown.length?shown.length+' Treffer':checked.size?checked.size+' geprüft':'Bereit';
 const filtered=shown.filter(r=>!countryFilter||byCode.get(r.legs[0].from)?.[2]===countryFilter);filtered.sort((a,b)=>$('#sort').value==='duration'?a.duration-b.duration||a.price-b.price:a.price-b.price);
 const list=$('#route-list');list.replaceChildren();if(!filtered.length&&ctx&&!controller)list.append(el('div','empty','Noch keine passende Verbindung.'));
 for(const r of filtered.slice(0,80))list.append(card(r));
}
function card(r){const root=el('article','route'),info=el('div','route-info'),meta=el('div','route-meta');
 meta.append(el('span','badge',r.legs.length>1?'SEPARATE TICKETS':'EIN TICKET'),el('span','',r.legs.every(l=>l.freshness.startsWith('live'))?'Aktuell beobachtet':'Preisindikator · Verfügbarkeit prüfen'));
 if(r.legs.length>1)meta.append(el('span','','Selbstumstieg · nicht geschützt'));
 info.append(meta);r.legs.forEach((l,i)=>{if(i){const gap=Math.round((stamp(l.dep)-stamp(r.legs[i-1].arr))/3600000);info.append(el('div','between',gap+' h Aufenthalt · Gepäck, Einreise und Unterkunft separat prüfen'))}
 const line=el('div','leg'),a=el('div',''),b=el('div','arrival'),track=el('div','track');
 a.append(el('b','code',l.from),el('span','city',airportName(l.from)),el('span','time',l.dep?fmt(l.dep):l.date+' · Zeit offen'));b.append(el('b','code',l.to),el('span','city',airportName(l.to)),el('span','time',fmt(l.arr)));
 track.append(el('b','',l.carrier),el('br'),el('span','',l.stops===0?'Nonstop':l.stops===null?'Stops offen':l.stops+' Stop(s)'));line.append(a,track,b);info.append(line);
 const links=el('div','route-meta'),link=el('a','',r.legs.length>1?'Ticket '+(i+1)+' · '+money(l.price)+' ↗':'Flugpreis prüfen ↗');link.href=l.link;link.target='_blank';link.rel='noopener noreferrer';links.append(link);if(l.checked)links.append(el('span','','Preischeck: '+fmt(l.checked)));info.append(links);});
 const price=el('div','pricebox');price.append(el('strong','',money(r.price)),el('small','','Flugpreis pro Person'));const link=el('a','route-link','Preis prüfen ↗');link.href=r.legs[0].link;link.target='_blank';link.rel='noopener noreferrer';price.append(link);root.append(info,price);return root;}
$('#sort').onchange=render;
fetch('./airports.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(a=>{airports=a;byCode=new Map(a.map(x=>[x[0],x]));updateDestination();$('#submit').disabled=false;}).catch(()=>{status('Flughafenkatalog nicht verfügbar. Bitte Seite aktualisieren.');$('#submit').disabled=true});$('#submit').disabled=true;
