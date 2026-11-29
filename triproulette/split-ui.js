(()=>{'use strict';
const $=id=>document.getElementById(id),form=$('profile'),start=$('splitStart'),stop=$('splitStop'),packageStart=$('liveStart'),section=$('splitOffers'),list=$('splitResults'),status=$('splitStatus'),Q=globalThis.TripQuality,W=globalThis.TripWorld;
const local=['localhost','127.0.0.1'].includes(location.hostname),url=local||location.hostname==='triproulette-two.vercel.app'?'/api/split':'https://triproulette-two.vercel.app/api/split';
let controller=null,running=false,rows=[],expiryTimer=0,snapshot=null;
const money=x=>new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR'}).format(x);
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const date=s=>typeof s==='string'?s.slice(0,10).split('-').reverse().join('.'):'';
const https=(s,host)=>{try{const u=new URL(s);return u.protocol==='https:'&&u.hostname===host}catch{return false}};
function link(label,href){const a=node('a',label,'secondary');a.setAttribute('href',href);a.target='_blank';a.rel='noopener noreferrer';return a}
function profile(){const d=new FormData(form);return {destination:d.get('destination'),start:d.get('start'),end:d.get('end'),min:Number(d.get('min')),max:Number(d.get('max')),budget:Number(d.get('budget')),adults:Number(d.get('adults')),airports:d.getAll('airport'),focus:d.get('focus')||'all'}}
function valid(r,p){
 return r?.kind==='separate_bookings'&&r.priceStatus==='indicative_flight_live_room'&&r.flightSource==='WhenToFly'&&r.hotelSource==='OBO Travel'&&p.airports.includes(r.origin)&&(p.destination==='ANY'||r.destination===p.destination)&&r.depart>=p.start&&r.home<=p.end&&r.nights>=p.min&&r.nights<=p.max&&Q.isPrivate({room_name:r.room})&&Number.isFinite(r.flightPrice)&&r.flightPrice>0&&Number.isFinite(r.hotelPrice)&&r.hotelPrice>0&&Number.isFinite(r.price)&&Math.abs(r.price-r.flightPrice-r.hotelPrice)<.011&&r.price<=p.budget&&https(r.flightUrl,'whentofly.io')&&https(r.hotelUrl,'onebookingonline.com')&&Number.isFinite(Date.parse(r.hotelQuotedAt))&&Date.parse(r.hotelQuotedAt)<=Date.now()+60000&&Math.min(Date.parse(r.hotelExpiresAt),Date.parse(r.hotelQuotedAt)+1800000)>Date.now();
}
function expiry(r){return Math.min(Date.parse(r.hotelExpiresAt),Date.parse(r.hotelQuotedAt)+1800000)}
function render(r){
 const a=node('article',undefined,'deal-card'),b=node('div',undefined,'deal-body');
 b.append(node('span',r.city+' · '+r.country+' · INDIVIDUALREISE','destination-tag'),node('h3',r.hotelName),node('p',r.origin+' → '+r.city+' · '+date(r.depart)+' – '+date(r.home)+' · '+r.nights+' Nächte'),node('div','✓ Privates Zimmer · '+r.room,'room-pill'),node('p','Hotel: '+date(r.checkIn)+' – '+date(r.checkOut)+(r.meal?' · '+r.meal:'')),node('p','Hinflug: '+(r.airline||'Fluggesellschaft nicht angegeben')+' · Ankunft '+r.outboundArrival+' · Rückflug '+r.returnDeparture,'world-note'));
 const prices=node('div',undefined,'world-cost-lines');
 for(const [label,amount] of [['Hin- und Rückflug · WhenToFly (Richtpreis)',r.flightPrice],['Privatzimmer · OBO Travel (Live-Preis)',r.hotelPrice]]){const row=node('div',undefined,'world-cost-row');row.append(node('span',label),node('strong',money(amount)));prices.append(row)}
 b.append(prices,node('div','Summe der Teilpreise · '+money(r.price),'price-value'),node('p','Flugpreis aus Cache, Hotel abgerufen '+new Date(r.hotelQuotedAt).toLocaleTimeString('de-DE')+'. Beide Preise vor separater Buchung bestätigen.','world-note'),node('p',r.priceNote||'Lokale Steuern oder Gebühren können hinzukommen.','world-note'));
 if(r.taxesIncluded!==true||r.feesIncluded!==true)b.append(node('p','Steuern/Gebühren nicht vollständig als enthalten bestätigt.','world-note'));
 if(Array.isArray(r.extraCharges)&&r.extraCharges.length)for(const charge of r.extraCharges){const label=typeof charge==='string'?charge:[charge?.label||charge?.name||charge?.type,charge?.amount,charge?.currency].filter(x=>x!==undefined&&x!==null).join(' ');if(label)b.append(node('small','Zusatzkosten laut Anbieter: '+label,'world-note'))}
 const actions=node('div',undefined,'actions');actions.append(link('Flugpreis prüfen ↗',r.flightUrl),link('Zimmerpreis prüfen ↗',r.hotelUrl));
 const map=node('button','Hotelkarte & Umgebung','secondary');map.type='button';map.onclick=()=>{if(expiry(r)<=Date.now()){prune();return}W.open({...r,title:r.hotelName,start:r.depart,end:r.home,providerId:'obo',detail:{hotel:r.hotelLocation},price:r.price},snapshot,3)};actions.append(map);b.append(actions,node('small','WhenToFly kann über Buchungslinks eine Provision erhalten. Keine Buchung oder Zahlung in NÄHEN.','world-note'));a.append(b);return a;
}
function prune(){
 clearTimeout(expiryTimer);const before=rows.length;rows=rows.filter(r=>expiry(r)>Date.now());
 if(rows.length!==before){const d=document.querySelector('dialog.world-sheet[data-offer-kind="separate_bookings"]');if(d?.open)d.close();draw();if(!running)status.textContent=rows.length?rows.length+' Kombinationen · abgelaufene Hotelpreise entfernt.':'Hotelpreise abgelaufen. Bitte neue Suche starten.'}
 if(rows.length)expiryTimer=setTimeout(prune,Math.max(1,Math.min(...rows.map(expiry))-Date.now()+20));
}
function draw(){list.replaceChildren(...rows.slice().sort((a,b)=>a.price-b.price).map(render));if(!rows.length&&!running)list.append(node('div','Keine passenden Kombinationen vorhanden.','empty'))}
function sync(){start.disabled=running||packageStart.disabled||Number(form.elements.adults.value)!==1;start.title=Number(form.elements.adults.value)!==1?'Beta unterstützt derzeit nur eine Person.':''}
new MutationObserver(sync).observe(packageStart,{attributes:true,attributeFilter:['disabled']});form.addEventListener('change',sync);sync();
form.addEventListener('submit',e=>{if(running){e.preventDefault();e.stopImmediatePropagation()}},true);
stop.onclick=()=>controller?.abort();
start.onclick=async()=>{
 if(running||packageStart.disabled||!form.reportValidity())return;
 const p=profile();if(p.adults!==1||!p.airports.length||p.start>=p.end||p.min>p.max||(Date.parse(p.end)-Date.parse(p.start))>31*86400000){section.hidden=false;status.textContent='Ungültiges Suchprofil. Bitte Reisedaten, Flughäfen und Reisedauer prüfen.';return}
 running=true;snapshot={...p,airport:p.airports};controller=new AbortController();packageStart.disabled=true;sync();stop.disabled=false;rows=[];clearTimeout(expiryTimer);section.hidden=false;list.replaceChildren();status.textContent='Flüge über alle gewählten Flughäfen suchen …';section.scrollIntoView({block:'start',behavior:'smooth'});
 const started=performance.now();let complete=false;
 function receive(msg){
  const d=msg.data||{};
  if(msg.type==='result'&&valid(d,p)){if(!rows.some(x=>x.hotelUrl===d.hotelUrl&&x.flightUrl===d.flightUrl)){rows.push(d);draw();prune()}status.textContent=rows.length+' Kombinationen gefunden · Hotelprüfung läuft …'}
  else if(msg.type==='progress'&&!rows.length)status.textContent=d.phase==='hotel'?'Privatzimmer in '+d.city+' prüfen …':d.flightCandidates?d.flightCandidates+' Flugkandidaten · Hotelprüfung folgt …':'Flüge über alle gewählten Flughäfen suchen …';
  else if(msg.type==='done'){complete=true;status.textContent=rows.length+' Kombinationen · '+(d.flightCandidates||0)+' Flugkandidaten · '+(d.hotelSearches||0)+' Hotelziele geprüft · '+((performance.now()-started)/1000).toFixed(1)+' s. '+(d.limited?'Anbieterlimit erreicht. ':d.errors?'Einige Abfragen fehlgeschlagen. ':'')+'Begrenzte Suche, weitere Ziele ungeprüft.'}
  else if(msg.type==='error'){complete=true;status.textContent=d.message||'Individualsuche nicht verfügbar.'}
 }
 try{
  const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p),signal:controller.signal});
  if(!response.ok){let msg='Individualsuche momentan nicht erreichbar (HTTP '+response.status+').';try{msg=(await response.json()).error||msg}catch{}throw Error(msg)}
  if(!response.body)throw Error('Keine Antwort der Reisequelle.');
  const reader=response.body.getReader(),decoder=new TextDecoder();let buf='';
  try{while(true){const {done,value}=await reader.read();if(done)break;buf+=decoder.decode(value,{stream:true});if(buf.length>1000000)throw Error('Ungültige Anbieterantwort');const lines=buf.split('\n');buf=lines.pop();for(const line of lines)if(line.trim())receive(JSON.parse(line))}
   if(buf.trim())receive(JSON.parse(buf));if(!complete)throw Error('Suche vorzeitig beendet. Bereits angezeigte Treffer bleiben sichtbar.');
  }finally{await reader.cancel().catch(()=>{})}
 }catch(e){status.textContent=controller.signal.aborted?'Individualsuche gestoppt.':String(e.message)}
 finally{running=false;controller=null;packageStart.disabled=false;stop.disabled=true;sync();if(!rows.length)draw()}
};
})();
