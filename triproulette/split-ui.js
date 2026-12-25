(()=>{'use strict';
const $=id=>document.getElementById(id),form=$('profile'),start=$('splitStart'),flightStart=$('flightStart'),stop=$('splitStop'),packageStart=$('liveStart'),section=$('splitOffers'),list=$('splitResults'),status=$('splitStatus'),Q=globalThis.TripQuality,W=globalThis.TripWorld;
const local=['localhost','127.0.0.1'].includes(location.hostname),url=local||location.hostname==='triproulette-two.vercel.app'?'/api/split':'https://triproulette-two.vercel.app/api/split';
let controller=null,running=false,rows=[],expiryTimer=0,snapshot=null,mode='individual',flightFrame=0;
const V=globalThis.TripOfferView,T=globalThis.TripThemes,F=globalThis.TripSpeed,flightCards=new WeakMap(),flightGroups=new Map(),flightOpen=new Map();
const flightView=$('flightView'),flightFilter=$('flightFilter'),flightSort=$('flightSort');
const countryNames=new Intl.DisplayNames(['de'],{type:'region'});
function display(r){const opt=[...form.elements.destination.options].find(o=>o.value===r.destination);return {...r,city:opt?.dataset.city||r.city,country:opt?.dataset.country||( /^[A-Z]{2}$/.test(r.country)?countryNames.of(r.country):r.country),start:r.depart,end:r.home}}
function themeCard(a,r){const t=T.catalog[r.destination];if(t){a.style.setProperty('--destination-accent',t.accent);a.style.setProperty('--flag-image','url('+JSON.stringify(T.flag(r.destination))+')')}}
const individualDisclaimer=$('splitDisclaimer').textContent;
const flightDisclaimer='Nur Hin- und Rückflug, ohne Unterkunft. Direktsuche bei WhenToFly: Flug-Richtpreise aus aktuellen oder zwischengespeicherten Angeboten (meist 2–7 Tage alt), keine bestätigte Verfügbarkeit. Gepäck und mögliche Zusatzkosten beim Anbieter prüfen. Gabelflüge: zwei separate Tickets. Suchumfang begrenzt.';
const money=x=>new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR'}).format(x);
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const date=s=>typeof s==='string'?s.slice(0,10).split('-').reverse().join('.'):'';
const https=(s,host)=>{try{const u=new URL(s);return u.protocol==='https:'&&u.hostname===host}catch{return false}};
function link(label,href){const a=node('a',label,'secondary');a.setAttribute('href',href);a.target='_blank';a.rel='noopener noreferrer';return a}
function profile(){const d=new FormData(form);return {destination:d.get('destination'),start:d.get('start'),end:d.get('end'),min:Number(d.get('min')),max:Number(d.get('max')),budget:Number(d.get('budget')),adults:Number(d.get('adults')),airports:d.getAll('airport'),openJaw:d.has('openJaw'),focus:d.get('focus')||'all'}}
function valid(r,p){
 if(p.mode==='flights')return r?.kind==='flight_only'&&r.priceStatus==='indicative_flight'&&r.flightSource==='WhenToFly'&&p.airports.includes(r.origin)&&Q.matchesDestination(p.destination,r.destination)&&r.depart>=p.start&&r.home<=p.end&&r.nights>=p.min&&r.nights<=p.max&&r.adults===p.adults&&Number.isFinite(r.pricePerAdult)&&r.pricePerAdult>0&&Number.isFinite(r.price)&&r.price>0&&r.price<=p.budget&&Math.abs(r.price-r.pricePerAdult*p.adults)<.011&&r.price===r.flightPrice&&https(r.flightUrl,'whentofly.io')&&(r.openJaw===true?(p.openJaw&&p.airports.includes(r.returnAirport)&&r.returnAirport!==r.origin&&https(r.returnFlightUrl,'whentofly.io')):r.returnAirport===undefined&&r.returnFlightUrl===undefined);
 return r?.kind==='separate_bookings'&&r.priceStatus==='indicative_flight_live_room'&&r.flightSource==='WhenToFly'&&r.hotelSource==='OBO Travel'&&p.airports.includes(r.origin)&&Q.matchesDestination(p.destination,r.destination)&&r.depart>=p.start&&r.home<=p.end&&r.nights>=p.min&&r.nights<=p.max&&Q.isPrivate({room_name:r.room})&&Number.isFinite(r.flightPrice)&&r.flightPrice>0&&Number.isFinite(r.hotelPrice)&&r.hotelPrice>0&&Number.isFinite(r.price)&&Math.abs(r.price-r.flightPrice-r.hotelPrice)<.011&&r.price<=p.budget&&https(r.flightUrl,'whentofly.io')&&https(r.hotelUrl,'onebookingonline.com')&&Number.isFinite(Date.parse(r.hotelQuotedAt))&&Date.parse(r.hotelQuotedAt)<=Date.now()+60000&&Math.min(Date.parse(r.hotelExpiresAt),Date.parse(r.hotelQuotedAt)+1800000)>Date.now();
}
function expiry(r){return r.kind==='flight_only'?Infinity:Math.min(Date.parse(r.hotelExpiresAt),Date.parse(r.hotelQuotedAt)+1800000)}
function renderFlight(r){
 if(flightCards.has(r))return flightCards.get(r);
 const o=display(r),a=node('article',undefined,'deal-card themed-card flight-only-card'),b=node('div',undefined,'deal-body');themeCard(a,o);a.append(V.destinationHero(o));
 b.append(node('span',o.city+' · '+o.country,'destination-tag'),node('h3',o.city+' ab '+r.origin+(r.openJaw?' · zurück nach '+r.returnAirport:'')),node('p',r.nights+' Nächte am Ziel · '+r.adults+' Erw. · '+date(r.depart)+' – '+date(r.home)));
 const panel=node('div',undefined,'flight-panel');
 const flight=(from,to,departure_time,arrival_time,airline,stops)=>({from,to,departure_time,arrival_time,direct:Number.isInteger(stops)?stops===0:undefined,duration_minutes:Q.timediff(departure_time,arrival_time),carrier_code:typeof airline==='string'?airline:undefined});
 panel.append(V.flightRow(flight(r.origin,r.destination,r.outboundDeparture,r.outboundArrival,r.airline,r.outboundStops),'HIN'),V.flightRow(flight(r.destination,r.returnAirport||r.origin,r.returnDeparture,r.returnArrival,r.openJaw?r.returnAirline:r.airline,r.returnStops),'ZURÜCK'));
 if(r.openJaw)b.append(node('span','Gabelflug · 2 separate Tickets','room-pill'));
 b.append(panel,node('p','Ortszeiten · Ist ein Stadtcode angegeben, den konkreten Flughafen beim Anbieter prüfen. Umstiege und Gepäck dort bestätigen.','world-note'));
 const price=node('div',undefined,'price');price.append(node('span','NUR FLÜGE · '+r.flightSource,'price-eyebrow'),node('div',money(r.price),'price-value'),node('small','Für '+r.adults+' · '+money(r.pricePerAdult)+' pro Person · Richtpreis · Buchungspreis prüfen'));
 if(r.openJaw)price.append(link('Hinflug prüfen ↗',r.flightUrl),link('Rückflug prüfen ↗',r.returnFlightUrl));
 else{const action=node('button','Flugpreis prüfen');action.type='button';action.onclick=()=>window.open(r.flightUrl,'_blank','noopener,noreferrer');price.append(action,link('Beim Anbieter ansehen ↗',r.flightUrl))}
 a.append(b,price);flightCards.set(r,a);return a;
}
function reconcile(root,cards){const keep=new Set(cards);for(const n of [...root.children])if(!keep.has(n))n.remove();cards.forEach((card,i)=>{if(root.children[i]!==card)root.insertBefore(card,root.children[i]||null)})}
function flightGroup(g){
 let v=flightGroups.get(g.code);
 if(!v){const element=node('details',undefined,'destination-group'),summary=node('summary',undefined,'destination-summary'),body=node('div',undefined,'destination-offers');element.append(summary,body);element.open=flightOpen.get(g.code)??(snapshot.destination!=='ANY');v={element,summary,body,signature:''};flightGroups.set(g.code,v);element.addEventListener('toggle',()=>{flightOpen.set(g.code,element.open);if(element.open)queueFlightDraw()})}
 const r=g.best,o=display(r),signature=[g.offers.length,r.price,r.origin,r.returnAirport,r.depart,r.home,...g.offers.map(x=>x.origin)].join('|');
 if(v.signature!==signature){v.signature=signature;const art=V.destinationHero(o);art.classList.add('group-hero');const info=node('div',undefined,'group-info');info.append(node('span',o.city+' · '+o.country,'group-title'),node('span',g.offers.length+' Hin- und Rückflüge · '+[...new Set(g.offers.map(x=>x.origin))].join(', '),'group-sub'),node('span',date(r.depart)+' – '+date(r.home)+' · '+r.nights+' Nächte'+(r.openJaw?' · zurück nach '+r.returnAirport:''),'group-sub'));const price=node('div',undefined,'group-price');price.append(node('span','AB · NUR FLÜGE'),node('strong',money(r.price)),node('small','Richtpreis'));v.summary.replaceChildren(art,info,price,node('span','⌄','group-arrow'));themeCard(v.element,o)}
 if(v.element.open)reconcile(v.body,g.offers.map(renderFlight));else v.body.replaceChildren();
 return v.element;
}
function drawFlights(){
 if(mode!=='flights'||!snapshot)return;
 const sorted=rows.slice().sort(flightSort.value==='adventure'?(a,b)=>W.score(b,snapshot)-W.score(a,snapshot)||a.price-b.price:(a,b)=>a.price-b.price);
 const groups=F.groupOffers(sorted),selected=flightFilter.value,opts=[['','Alle Ziele'],...groups.map(g=>[g.code,display(g.best).city+' ('+g.offers.length+')'])];if(flightFilter.dataset.options!==JSON.stringify(opts)){flightFilter.replaceChildren(...opts.map(([v,t])=>new Option(t,v)));flightFilter.dataset.options=JSON.stringify(opts);if(opts.some(([v])=>v===selected))flightFilter.value=selected}
 const shown=flightFilter.value?sorted.filter(r=>r.destination===flightFilter.value):sorted;
 $('flightCount').textContent=rows.length;$('flightBest').textContent=rows.length?money(Math.min(...rows.map(r=>r.price))):'–';$('flightResultCount').textContent=shown.length+' passende Hin- und Rückflüge';
 const cards=flightView.value==='group'?F.groupOffers(shown).map(flightGroup):shown.map(renderFlight);if(!cards.length)cards.push(node('div',running?'Flüge werden gesucht …':'Keine passenden Flüge gefunden.','empty'));reconcile(list,cards)
}
function queueFlightDraw(){if(!flightFrame)flightFrame=requestAnimationFrame(()=>{flightFrame=0;drawFlights()})}
for(const control of [flightView,flightFilter,flightSort])control.addEventListener('change',drawFlights);
function render(r){
 if(r.kind==='flight_only')return renderFlight(r);
 const a=node('article',undefined,'deal-card'),b=node('div',undefined,'deal-body');
 b.append(node('span',r.city+' · '+r.country+' · INDIVIDUALREISE','destination-tag'),node('h3',r.hotelName),node('p',r.origin+' → '+r.city+' · '+date(r.depart)+' – '+date(r.home)+' · '+r.nights+' Nächte'),node('div','✓ Privates Zimmer · '+r.room,'room-pill'),node('p','Hotel: '+date(r.checkIn)+' – '+date(r.checkOut)+(r.meal?' · '+r.meal:'')),node('p','Hinflug: '+(r.airline||'Fluggesellschaft nicht angegeben')+' · Ankunft '+r.outboundArrival+' · Rückflug '+r.returnDeparture,'world-note'));
 const prices=node('div',undefined,'world-cost-lines');
 for(const [label,amount] of [['Hin- und Rückflug · WhenToFly (Richtpreis)',r.flightPrice],['Privatzimmer · OBO Travel (Live-Preis)',r.hotelPrice]]){const row=node('div',undefined,'world-cost-row');row.append(node('span',label),node('strong',money(amount)));prices.append(row)}
 b.append(prices,node('div','Richtpreis gesamt · '+money(r.price),'price-value'),node('p','Flug-Richtpreis, Hotel abgerufen '+new Date(r.hotelQuotedAt).toLocaleTimeString('de-DE')+'. Beide Preise vor separater Buchung bestätigen.','world-note'),node('p',r.priceNote||'Lokale Steuern oder Gebühren können hinzukommen.','world-note'));
 if(r.taxesIncluded!==true||r.feesIncluded!==true)b.append(node('p','Steuern/Gebühren nicht vollständig als enthalten bestätigt.','world-note'));
 if(Array.isArray(r.extraCharges)&&r.extraCharges.length)for(const charge of r.extraCharges){const label=typeof charge==='string'?charge:[charge?.label||charge?.name||charge?.type,charge?.amount,charge?.currency].filter(x=>x!==undefined&&x!==null).join(' ');if(label)b.append(node('small','Zusatzkosten laut Anbieter: '+label,'world-note'))}
 const actions=node('div',undefined,'actions');actions.append(link('Flugpreis prüfen ↗',r.flightUrl),link('Zimmerpreis prüfen ↗',r.hotelUrl));
 const map=node('button','Hotelkarte & Umgebung','secondary');map.type='button';map.onclick=()=>{if(expiry(r)<=Date.now()){prune();return}W.open({...r,title:r.hotelName,start:r.depart,end:r.home,providerId:'obo',detail:{hotel:r.hotelLocation},price:r.price},snapshot,3)};actions.append(map);b.append(actions,node('small','WhenToFly kann über Buchungslinks eine Provision erhalten. Keine Buchung oder Zahlung in NÄHEN.','world-note'));a.append(b);return a;
}
function prune(){
 clearTimeout(expiryTimer);const before=rows.length;rows=rows.filter(r=>expiry(r)>Date.now());
 if(rows.length!==before){const d=document.querySelector('dialog.world-sheet[data-offer-kind="separate_bookings"]');if(d?.open)d.close();draw();if(!running)status.textContent=rows.length?rows.length+' Kombinationen · abgelaufene Hotelpreise entfernt.':'Hotelpreise abgelaufen. Bitte neue Suche starten.'}
 const next=Math.min(...rows.map(expiry));if(Number.isFinite(next))expiryTimer=setTimeout(prune,Math.max(1,next-Date.now()+20));
}
function draw(){if(mode==='flights'){queueFlightDraw();return}list.replaceChildren(...rows.slice().sort((a,b)=>a.price-b.price).map(render));if(!rows.length&&!running)list.append(node('div',mode==='flights'?'Keine passenden Flüge gefunden.':'Keine passenden Kombinationen vorhanden.','empty'))}
function sync(){flightStart.disabled=running||packageStart.disabled;start.disabled=running||packageStart.disabled||Number(form.elements.adults.value)!==1;start.title=Number(form.elements.adults.value)!==1?'Beta unterstützt derzeit nur eine Person.':''}
new MutationObserver(sync).observe(packageStart,{attributes:true,attributeFilter:['disabled']});form.addEventListener('change',sync);sync();
form.addEventListener('submit',e=>{if(running){e.preventDefault();e.stopImmediatePropagation()}else{section.hidden=true;$('offers').classList.remove('split-active');clearTimeout(expiryTimer)}},true);
stop.onclick=()=>controller?.abort();
async function runMode(nextMode){
 if(running||packageStart.disabled||!form.reportValidity())return;
 const p={...profile(),mode:nextMode};if(!(nextMode==='flights'?[1,2].includes(p.adults):p.adults===1)||!p.airports.length||p.start>=p.end||p.min>p.max||(Date.parse(p.end)-Date.parse(p.start))>31*86400000){section.hidden=false;status.textContent='Ungültiges Suchprofil. Bitte Reisedaten, Flughäfen und Reisedauer prüfen.';return}
 mode=nextMode;section.classList.toggle('flight-mode',mode==='flights');$('offers').classList.add('split-active');$('flightControls').hidden=mode!=='flights';$('flightMetrics').hidden=mode!=='flights';flightGroups.clear();flightOpen.clear();flightFilter.replaceChildren(new Option('Alle Ziele',''));flightFilter.dataset.options='';$('flightCount').textContent='0';$('flightBest').textContent='–';$('flightChecks').textContent='0';$('flightProgress').value=0;$('flightProgress').max=Math.ceil(p.airports.length/4);$('splitTitle').textContent=mode==='flights'?'Nur Flüge':'Individualreisen · Beta';$('splitDisclaimer').textContent=mode==='flights'?flightDisclaimer:individualDisclaimer;
 running=true;snapshot={...p,airport:p.airports};controller=new AbortController();packageStart.disabled=true;sync();stop.disabled=false;rows=[];clearTimeout(expiryTimer);section.hidden=false;list.replaceChildren();status.textContent='Flüge über alle gewählten Flughäfen suchen …';section.scrollIntoView({block:'start',behavior:'smooth'});
 const started=performance.now();let complete=false;
 function receive(msg){
  const d=msg.data||{};if(mode==='flights'&&(msg.type==='progress'||msg.type==='done')){if(Number.isFinite(d.batchesTotal))$('flightProgress').max=Math.max(1,d.batchesTotal);if(Number.isFinite(d.batchesChecked)){$('flightProgress').value=d.batchesChecked;$('flightChecks').textContent=d.batchesChecked}}
  if(msg.type==='result'&&valid(d,p)){if(!rows.some(x=>x.hotelUrl===d.hotelUrl&&x.flightUrl===d.flightUrl&&x.returnFlightUrl===d.returnFlightUrl&&x.returnAirport===d.returnAirport&&x.depart===d.depart&&x.home===d.home&&x.origin===d.origin&&x.destination===d.destination&&x.outboundDeparture===d.outboundDeparture&&x.returnDeparture===d.returnDeparture)){rows.push(d);draw();prune()}status.textContent=mode==='flights'?rows.length+' Flüge gefunden · weitere Flughäfen werden geprüft …':rows.length+' Kombinationen gefunden · Hotelprüfung läuft …'}
  else if(msg.type==='progress'&&!rows.length)status.textContent=d.phase==='hotel'?'Privatzimmer in '+d.city+' prüfen …':d.flightCandidates?d.flightCandidates+' Flugkandidaten'+(mode==='flights'?' · Suche läuft …':' · Hotelprüfung folgt …'):'Flüge über alle gewählten Flughäfen suchen …';
  else if(msg.type==='done'){complete=true;status.textContent=(mode==='flights'?rows.length+' Hin- und Rückflüge · '+(d.batchesChecked||0)+' von '+(d.batchesTotal||0)+' Flugabfragen bearbeitet · ':rows.length+' Kombinationen · '+(d.flightCandidates||0)+' Flugkandidaten · '+(d.hotelSearches||0)+' Hotelziele geprüft · ')+((performance.now()-started)/1000).toFixed(1)+' s. '+(d.limited?'Anbieterlimit erreicht. ':d.errors?'Einige Abfragen fehlgeschlagen. ':'')+'Begrenzte Suche, weitere Ziele ungeprüft.'}
  else if(msg.type==='error'){complete=true;status.textContent=d.message||'Reisesuche nicht verfügbar.'}
 }
 try{
  if(nextMode==='flights'){
   const {search}=await import('./split-engine.mjs?v=2');
   const report=await search(p,{signal:controller.signal,onResult:d=>receive({type:'result',data:d}),onProgress:d=>receive({type:'progress',data:d})});
   if(controller.signal.aborted)throw Error('Suche gestoppt.');
   receive({type:'done',data:{...report,errors:report.errors.length}});
  }else{
  const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p),signal:controller.signal});
  if(!response.ok){let msg='Reisesuche momentan nicht erreichbar (HTTP '+response.status+').';try{msg=(await response.json()).error||msg}catch{}throw Error(msg)}
  if(!response.body)throw Error('Keine Antwort der Reisequelle.');
  const reader=response.body.getReader(),decoder=new TextDecoder();let buf='';
  try{while(true){const {done,value}=await reader.read();if(done)break;buf+=decoder.decode(value,{stream:true});if(buf.length>1000000)throw Error('Ungültige Anbieterantwort');const lines=buf.split('\n');buf=lines.pop();for(const line of lines)if(line.trim())receive(JSON.parse(line))}
   if(buf.trim())receive(JSON.parse(buf));if(!complete)throw Error('Suche vorzeitig beendet. Bereits angezeigte Treffer bleiben sichtbar.');
  }finally{await reader.cancel().catch(()=>{})}
  }
 }catch(e){status.textContent=controller.signal.aborted?'Suche gestoppt.':String(e.message)}
 finally{running=false;controller=null;packageStart.disabled=false;stop.disabled=true;sync();draw()}
}
start.onclick=()=>runMode('individual');flightStart.onclick=()=>runMode('flights');
})();
