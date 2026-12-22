const $=s=>document.querySelector(s), content=$('#content'), modal=$('#modal'), body=$('#modal-body');
const cfg=window.NAEHEN_CONFIG, api=window.supabase&&cfg?window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey):null;
const escapeHtml=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const e=escapeHtml, money=x=>new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(Number(x)||0), num=x=>new Intl.NumberFormat('de-DE',{maximumFractionDigits:1}).format(Number(x)||0);
const duration=x=>Math.floor(x/60)+'h '+Math.round(x%60)+'m';
const stamp=x=>new Date(x).toLocaleString('de-DE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
const colors=['#68defc','#a4f5b1','#ffb46b','#a89aff','#f599c2','#f4e16b'];
const labelKind=a=>a.ul?'UL-Flugplatz':a.kind===1?'Flugplatz':a.kind===2?'Regionalairport':'Verkehrsflughafen';
const code=a=>a.iata||a.code;
const labelAirport=a=>code(a)+' · '+a.name;
const fits=(a,m)=>!!a&&(!a.ul||m.class===1)&&(a.kind===1?3:a.kind===2?4:5)>=m.class&&Math.max(a.hard,m.soft?a.soft:0)>=m.runway;
const [models,photos]=await Promise.all([fetch('./models.json?v=1').then(r=>r.json()),fetch('./photos.json?v=2').then(r=>r.json()).catch(()=>({}))]);
const modelById=new Map(models.map(m=>[m.id,m]));
let session=null,state=null,view='dashboard',busy=false,clockOffset=0,map=null,mapLayer=null,mapView=null,airportsTimer,searchNonce=0;
function notice(message=''){ $('#status').textContent=message;}
function show(title,html){$('#modal-title').textContent=title;body.innerHTML=html;if(!modal.open)modal.showModal();}
function close(){if(modal.open)modal.close();}
$('#close').addEventListener('click',close);
const errorIn=(root,msg)=>{const a=root.querySelector(':scope > .form-error')||root.querySelector('.form-error');if(a)a.textContent=msg;else notice(msg)};
const fail=err=>err?.message||'Verbindung fehlgeschlagen.';
const transientNetwork = (error,status) => status===0 || [502,503,504].includes(status) || /failed to fetch|networkerror|network error|load failed|fetch failed|aborted/i.test(error?.message||String(error));
async function rpc(name,args={}){
 if(!api)throw Error('NÄHEN-Anmeldung nicht verfügbar.');
 // The quote and catalog search are read-only; state settlement is idempotent.
 // Never automatically repeat a purchase, route opening or other mutation.
 const safe=name==='naa_state'||name==='naa_search_airports'||(name==='naa_command'&&args.p_action==='quote');
 for(let i=0;i<(safe?3:1);i++){
  let result;
  try{result=await api.rpc(name,args);}catch(error){result={error,status:0};}
  if(!result.error)return result.data;
  if(!transientNetwork(result.error,result.status))throw Error(result.error.message||String(result.error));
  if(!safe)throw Error('Verbindung unterbrochen. Prüfe deinen Kontostand bzw. die Flotte, bevor du die Aktion erneut ausführst.');
  if(i<2)await new Promise(resolve=>setTimeout(resolve,350*(i+1)));
 }
 throw Error('Verbindung zum Spielserver unterbrochen. Deine Eingaben bleiben erhalten. Bitte die Prognose erneut versuchen.');
}
async function cmd(action,data){return rpc('naa_command',{p_action:action,p_data:data});}
function statusRoute(r,m,now=Date.now()+clockOffset){if(!r)return {text:'Am Heimatflughafen',pct:0};const diff=(now-Date.parse(r.next_departure))/60000, outbound=r.duration+r.booked_delay, turn=m.turn, inbound=r.duration;if(diff<0)return {text:'Geplant · '+stamp(r.next_departure),pct:0};if(diff<outbound)return {text:'Hinflug',pct:Math.max(0,diff/outbound)};if(diff<outbound+turn)return {text:'Am Ziel · Turnaround',pct:1};if(diff<outbound+turn+inbound)return {text:'Rückflug',pct:Math.max(0,(diff-outbound-turn)/inbound)};return {text:'Abrechnung ausstehend',pct:1};}
function login(){show('Mit NÄHEN anmelden','<form class="form" id="login"><p class="muted">Dein bestehender NÄHEN-Account. Es wird kein neues Passwort benötigt.</p><label>E-Mail<input type="email" name="email" autocomplete="username" required></label><label>Passwort<input type="password" name="password" autocomplete="current-password" required></label><p class="form-error"></p><button class="primary">Anmelden</button></form>');const f=$('#login');f.onsubmit=async ev=>{ev.preventDefault();const b=f.querySelector('button');b.disabled=true;const d=new FormData(f);try{const {data,error}=await api.auth.signInWithPassword({email:String(d.get('email')).trim(),password:String(d.get('password'))});if(error)throw error;session=data.session;close();await refresh()}catch{errorIn(f,'Anmeldung fehlgeschlagen. Prüfe deine NÄHEN-Zugangsdaten.')}finally{b.disabled=false;}}}
$('#account').onclick=()=>session?show('Account','<p>Du bist mit deinem NÄHEN-Account angemeldet.</p><button class="danger" id="logout">Abmelden</button>'):login();
body.addEventListener('click',async ev=>{if(ev.target.id==='logout'){const {error}=await api.auth.signOut({scope:'local'});if(error){notice(error.message);return}session=null;state=null;close();render();}});
async function refresh(){if(busy)return;busy=true;try{if(!session){state=null;render();return}state=await rpc('naa_state');clockOffset=Date.parse(state.server_time)-Date.now();notice('');render()}catch(err){notice(fail(err));if(!state)content.innerHTML='<div class="panel">Der Spielserver ist momentan nicht verfügbar. <button data-action="refresh" class="secondary">Erneut versuchen</button></div>'}finally{busy=false}}
function photo(m){const p=photos[m.id];return '<div class="photo"><div class="illustration" aria-hidden="true">✈</div>'+(p?'<img loading="lazy" decoding="async" referrerpolicy="no-referrer" src="'+e(p.url)+'" alt="'+e(m.name)+'" data-pic>':'')+'<span class="tag">'+e(m.id)+'</span></div>'}
function photoCredit(m){const p=photos[m.id];return p?'<a class="credit" href="'+e(p.file)+'" target="_blank" rel="noopener">'+e(p.author)+' · '+e(p.license)+'</a>':'<small class="credit">Typillustration</small>'}
function airportCard(a){const p=photos[a.code]||photos[a.iata];return (p?'<figure class="airport-photo"><img loading="lazy" referrerpolicy="no-referrer" data-pic src="'+e(p.url)+'" alt="'+e(a.name)+'"><figcaption><a class="credit" href="'+e(p.file)+'" target="_blank" rel="noopener">'+e(p.author)+' · '+e(p.license)+'</a></figcaption></figure>':'')+'<div class="row"><div><b><span class="code">'+e(code(a))+'</span> · '+e(a.name)+'</b><small>'+e(a.code)+' · '+e(a.country)+' · '+e(labelKind(a))+'</small><small>'+ (a.hard?'Asphalt/Beton '+num(a.hard)+' m':a.soft?'Naturpiste '+num(a.soft)+' m':'Keine bekannte Pistenlänge')+(a.ul?' · ausschließlich UL':'')+'</small></div><span class="tag">'+e(labelKind(a))+'</span></div>'}
function installAirportSearch(container,onChoose,{query='',selected=null,filter=null}={}){
 container.innerHTML='<div class="airport-find"><label>Flugplatz suchen<input data-airport-query placeholder="IATA, ICAO, Ort oder Name" value="'+e(query)+'" autocomplete="off"></label><div class="selected-airport" data-selected '+(selected?'':'hidden')+'></div><div class="airport-results" data-airport-results></div><p class="form-error"></p></div>';
 const inp=container.querySelector('[data-airport-query]'),results=container.querySelector('[data-airport-results]'),sel=container.querySelector('[data-selected]');
 let nonce=0,localTimer;
 const drawSelected=a=>{sel.hidden=false;sel.innerHTML='<b>'+e(labelAirport(a))+'</b><div class="muted">'+e(labelKind(a))+' · '+num(Math.max(a.hard,a.soft))+' m · '+e(a.country)+'</div>'}
 if(selected)drawSelected(selected);
 async function lookup(){const token=++nonce;results.hidden=false;results.style.removeProperty('display');results.textContent='Suche läuft …';try{let rows=await rpc('naa_search_airports',{p_query:inp.value,p_limit:40});if(!container.isConnected||token!==nonce)return;results.replaceChildren();if(!rows.length)results.textContent='Keine Flugplätze gefunden.';for(const a of rows){const btn=document.createElement('button');btn.type='button';btn.className='airport-result';const allowed=!filter||filter(a);btn.disabled=!allowed;btn.innerHTML='<span><b>'+e(code(a))+' · '+e(a.name)+'</b><small>'+e(a.code)+' / '+e(a.country)+' · '+e(labelKind(a))+'</small></span><span class="muted">'+num(Math.max(a.hard,a.soft))+' m'+(!allowed?'<br>nicht geeignet':'')+'</span>';btn.onclick=()=>{drawSelected(a);onChoose(a);results.hidden=true;results.style.display='none';inp.value=labelAirport(a);};results.append(btn);}}
 catch(err){if(token===nonce)results.textContent=fail(err)}}
 inp.oninput=()=>{clearTimeout(localTimer);results.hidden=false;results.style.removeProperty('display');localTimer=setTimeout(lookup,220)};inp.onfocus=()=>{if(results.hidden){inp.select();}};void lookup();
}
function createAirline(){
 if(!session)return login();let hub=null;
 show('Airline gründen','<form class="form" id="create"><p class="muted">10 Mio. € Startkapital. Ein Drehkreuz und deine eigene Identität. Der gewählte Heimatflughafen gilt zunächst dauerhaft.</p><div class="form-grid"><label>Airline-Name<input name="name" required minlength="2" maxlength="32" placeholder="Näh Air"></label><label>ICAO-Spielcode (3 Buchstaben)<input name="code" required pattern="[A-Za-z]{3}" maxlength="3" placeholder="NAH"></label></div><label>Airline-Farbe<input name="color" type="color" value="#68defc"></label><div id="hub-search"></div><p class="form-error"></p><button class="primary" type="submit" disabled>Airline gründen</button></form>');
 const form=$('#create'),button=form.querySelector('button[type=submit]');
 installAirportSearch($('#hub-search'),a=>{hub=a;button.disabled=false},{filter:a=>Math.max(a.hard,a.soft)>=400});
 form.onsubmit=async ev=>{ev.preventDefault();if(!hub)return;button.disabled=true;const d=new FormData(form);try{await cmd('create',{name:d.get('name'),code:d.get('code'),color:d.get('color'),hub:hub.code});close();view='fleet';await refresh()}catch(err){errorIn(form,fail(err))}finally{button.disabled=false;}}
}
const kpi=(title,value,cls='')=>'<div class="kpi"><span>'+title+'</span><strong class="'+cls+'">'+e(value)+'</strong></div>';
const signed=x=>'<b class="'+(x>=0?'positive':'negative')+'">'+e((x>=0?'+':'')+money(x))+'</b>';
function noAirline(){return '<div class="panel empty"><h2>Dein Airline-Abenteuer beginnt hier.</h2><p>Gründe eine Airline mit 10 Millionen Spiel-Euro und deinem Wunsch-Hub.</p><button class="primary" data-action="create">Airline gründen</button></div>'}
function preview(){
 const cards=['EDWN · Klausheide','EDWL · Langeoog','DE-0196 · Erkelenz-Kückhoven','FMO · Münster/Osnabrück','DTM · Dortmund','LHR · Heathrow'];
 return '<div class="grid2"><div class="panel"><div class="overline">WILLKOMMEN IM COCKPIT</div><h2>Vom UL-Platz bis zum Mega-Hub.</h2><p class="muted">Gründe eine Airline, kaufe oder lease Flugzeuge und plane deine ersten Umläufe. Die Konkurrenz deiner Freunde beeinflusst den Markt.</p><button class="primary" data-action="login">Mit NÄHEN anmelden</button></div><div class="panel"><h3>Deine Welt</h3>'+cards.map(x=>'<div class="row"><b>'+e(x)+'</b><span class="tag">Airport</span></div>').join('')+'</div></div><div class="panel"><h2>Flugzeugmarkt</h2>'+marketCards(true)+'</div>'
}
function marketCards(previewMode=false){return '<div class="cards">'+models.map(m=>{const fit=state?.hub?fits(state.hub,m):true;return '<article class="aircraft market-card" data-compatible="'+(fit?'yes':'no')+'">'+photo(m)+'<div class="body"><h3>'+e(m.name)+'</h3>'+photoCredit(m)+'<div class="specs"><div><span class="muted">Sitze</span><strong>'+m.seats+'</strong></div><div><span class="muted">Spielreichweite</span><strong>'+num(m.range)+' km</strong></div><div><span class="muted">Piste ab</span><strong>'+num(m.runway)+' m</strong></div><div><span class="muted">Cruise</span><strong>'+num(m.speed)+' km/h</strong></div></div><p class="muted">'+(m.soft?'Naturpisten möglich':'Befestigte Piste erforderlich')+'</p>'+
 (!fit?'<p class="negative">Nicht kompatibel mit deinem Hub</p>':'')+'<div class="actions"><button class="secondary" data-action="buy" data-model="'+e(m.id)+'" '+(previewMode||!fit||state?.airline?.cash<m.buy?'disabled':'')+'>Kauf<br>'+e(money(m.buy))+'</button><button class="primary" data-action="lease" data-model="'+e(m.id)+'" '+(previewMode||!fit||state?.airline?.cash<m.lease?'disabled':'')+'>Leasing<br>'+e(money(m.lease))+'</button></div><p class="muted">Leasing zusätzlich '+e(money(m.daily))+' / Tag</p></div></article>'}).join('')+'</div>'}
function fleetCards(){if(!state.fleet.length)return '<p class="empty">Noch keine Flugzeuge. Wähle unten dein erstes Flugzeug.</p>';
 return '<div class="cards">'+state.fleet.map(f=>{const m=f.model_info,st=statusRoute(f.route,m);return '<article class="aircraft fleet-card">'+photo(m)+'<div class="body"><h3>'+e(f.name||m.name)+'</h3><span class="code">'+e(f.registration)+'</span><div class="specs"><div><span class="muted">Modell</span><strong>'+e(m.name)+'</strong></div><div><span class="muted">Betriebszeit</span><strong>'+num(f.hours)+' h</strong></div><div><span class="muted">Besitz</span><strong>'+(f.leased?'Leasing':'Eigentum')+'</strong></div><div><span class="muted">Status</span><strong>'+e(st.text)+'</strong></div></div>'+(f.route?'<p>⇄ '+e(code(state.hub))+' – '+e(code(f.destination_info))+'</p><div class="progress"><i style="width:'+Math.round(st.pct*100)+'%"></i></div>':'')+'<div class="actions" style="margin-top:12px"><button class="secondary" data-action="rename" data-id="'+e(f.id)+'">Name</button>'+(f.route?'<button class="danger" data-action="stop" data-id="'+e(f.id)+'" '+(f.route.stopping?'disabled':'')+'>Umlauf beenden</button>':'<button class="primary" data-action="route" data-id="'+e(f.id)+'">Route planen</button><button class="ghost" data-action="sell" data-id="'+e(f.id)+'">'+(f.leased?'Zurückgeben':'Verkaufen')+'</button>')+'</div>'+photoCredit(m)+'</div></article>'}).join('')+'</div>'}
function routeCards(){const fs=state.fleet.filter(f=>f.route);if(!fs.length)return '<div class="empty">Noch keine Routen. Plane einen wiederkehrenden Umlauf mit einem freien Flugzeug.</div>';return fs.map(f=>{const r=f.route,m=f.model_info,st=statusRoute(r,m);return '<div class="panel"><div class="section-title"><h3><span class="code">'+e(code(state.hub))+'</span> ⇄ <span class="code">'+e(code(f.destination_info))+'</span></h3><span class="tag">'+e(r.stopping?'Beendet nach Landung':st.text)+'</span></div><p class="muted">'+e(f.registration)+' · '+e(m.name)+' · '+e(f.destination_info.name)+'</p><div class="route-stats"><div>Strecke<b>'+num(r.distance)+' km</b></div><div>Flugzeit je Richtung<b>'+duration(r.duration)+'</b></div><div>Umläufe / Tag<b>'+r.rounds+'</b></div><div>Ticketpreis<b>'+e(money(r.fare))+'</b></div><div>Gebucht je Strecke<b>'+r.booked_pax+' / '+m.seats+'</b></div><div>Marge / Umlauf<b>'+signed(r.booked_revenue-r.booked_cost)+'</b></div></div><div class="progress"><i style="width:'+Math.round(st.pct*100)+'%"></i></div><p class="muted">Nächster Start: '+stamp(r.next_departure)+' · Abgerechnete Umläufe '+r.rotations+' · Gesamtmarge '+e(money(r.profit))+'</p><button class="secondary" data-action="stop" data-id="'+e(f.id)+'" '+(r.stopping?'disabled':'')+'>Umlauf beenden</button></div>'}).join('')}
function rankings(){return '<div class="panel"><div class="section-title"><h2>Airline League</h2><span class="tag">Gemeinsame Welt</span></div><p class="muted">Unternehmenswert = Kontostand + geschätzter Restwert eigener Flugzeuge. Nur Airline-Daten werden geteilt, keine E-Mail-Adressen.</p><div class="list">'+(state.rankings.length?state.rankings.map((a,i)=>'<div class="row"><div class="rank-row"><span class="rank-no">'+(i+1)+'</span><i class="flag" style="background:'+e(a.color)+'"></i><div><b>'+e(a.name)+' <span class="code">'+e(a.code)+'</span></b><small>'+e(a.hub)+' · '+a.planes+' Flugzeuge · '+num(a.passengers)+' Pax</small></div></div><div><b>'+e(money(a.value))+'</b><small>Gewinn '+e(money(a.revenue-a.expense))+'</small></div></div>').join(''):'<p class="muted">Noch keine Airline in der Liga.</p>')+'</div></div>'}
function ledger(){return '<div class="panel"><div class="section-title"><h2>Transaktionen</h2><span class="tag">Server-Abrechnung</span></div><div class="list">'+(state.ledger.length?state.ledger.map(l=>'<div class="row"><div><b>'+e(l.label)+'</b><small>'+stamp(l.occurred_at)+' · '+e(l.kind)+'</small></div>'+signed(l.amount)+'</div>').join(''):'<p class="muted">Noch keine Buchungen.</p>')+'</div></div>'}
function mapHtml(){return '<div class="panel"><div class="section-title"><h2>Live Flight Map</h2><span class="tag">Simulation · keine echten Live-Flüge</span></div><div class="map-wrap"><div class="map" id="map"><div class="map-fallback">Weltkarte wird geladen …</div></div></div><div class="map-legend"><span>✈ Simulierte Maschinen der Liga</span><span>◉ Airport</span><span>Linien = geplante Flüge</span></div></div>'}
function trafficList(){
 const active=state.traffic.filter(t=>{const st=statusRoute(t,{turn:t.turnaround});return ['Hinflug','Rückflug','Am Ziel · Turnaround'].includes(st.text)}).length;
 return '<div class="panel board-panel"><div class="section-title"><h2>Flight Board</h2><span class="tag board-count">'+active+' unterwegs / '+state.traffic.length+' Umläufe</span></div><div class="board-head"><span>FLUG / AIRLINE</span><span>STRECKE</span><span>STATUS</span></div><div class="list">'+(state.traffic.length?state.traffic.map(t=>{
 const st=statusRoute(t,{turn:t.turnaround}),isLive=st.text==='Hinflug'||st.text==='Rückflug';
 const from=st.text==='Rückflug'?t.destination_iata||t.destination:t.origin_iata||t.origin;
 const to=st.text==='Rückflug'?t.origin_iata||t.origin:t.destination_iata||t.destination;
 return '<div class="board-flight"><div class="flight-identity"><i class="flight-color" style="background:'+e(t.color)+'"></i><div><b>'+e(t.registration)+'</b><small>'+e(t.airline)+' · '+e(t.model)+'</small></div></div><div class="flight-path"><b>'+e(from)+'</b><span>✈</span><b>'+e(to)+'</b><small> '+(t.booked_delay?' · +'+t.booked_delay+' Min.':'')+'</small></div><div class="flight-state"><span class="tag '+(isLive?'flight-live':'')+'">'+e(st.text)+'</span>'+(isLive?'<div class="progress"><i style="width:'+Math.round(st.pct*100)+'%"></i></div>':'')+'</div></div>';
 }).join(''):'<p class="empty">Keine Flugbewegungen. Starte deine erste Route, um die Live Map zum Leben zu erwecken.</p>')+'</div></div>'
}
function teardownMap(){if(map){mapView={center:map.getCenter(),zoom:map.getZoom()};map.remove();map=null;mapLayer=null}}
const pageMeta={
 dashboard:['01','Operations Center','Dein Airline-Status in Echtzeit.'],
 map:['02','Live Map','Alle simulierten Flugbewegungen auf einer Weltkarte.'],
 fleet:['03','Flottenmanagement','Besitz, Leasing und Flugzeugmarkt.'],
 routes:['04','Routennetz & Umläufe','Strecken, Flugpläne und Auslastung.'],
 airports:['05','Airport Directory','Vom Ultraleichtflugplatz bis zum internationalen Hub.'],
 finance:['06','Finanzen','Jede Buchung, jeder Flug, jede Abrechnung.'],
 rank:['07','Airline League','Vergleiche deine Airline mit deinen Freunden.']
};
const moreMenu=$('#more-menu'),moreButton=$('#nav-more');
function closeMore(){moreMenu.hidden=true;moreButton.setAttribute('aria-expanded','false')}
moreButton.addEventListener('click',()=>{moreMenu.hidden=!moreMenu.hidden;moreButton.setAttribute('aria-expanded',String(!moreMenu.hidden))});
document.addEventListener('click',ev=>{if(!moreMenu.hidden&&!moreMenu.contains(ev.target)&&!moreButton.contains(ev.target))closeMore()});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape')closeMore()});
window.addEventListener('resize',()=>{if(innerWidth>850)closeMore()});
function render(){
 teardownMap();
 const meta=pageMeta[view]||pageMeta.dashboard;
 const own=state?.airline;
 $('#hero').hidden=!!own;
 $('#ops-heading').hidden=!own;
 $('#airline-strip').hidden=!own;
 $('#top-ops').hidden=!own;
 $('#top-ops').innerHTML=own?'<span class="code">'+e(own.code)+'</span><b>'+e(money(own.cash))+'</b>':'';
 $('#ops-kicker').textContent='OPERATIONS / '+meta[0];
 $('#ops-title').textContent=meta[1];$('#ops-subtitle').textContent=meta[2];
 if(own){$('#airline-strip').innerHTML='<div class="airline-id"><span class="airline-mark" style="--airline-color:'+e(own.color)+'">'+e(own.code)+'</span><div><b>'+e(own.name)+'</b><small>'+e(code(state.hub))+' · '+e(state.hub.name)+' · Heimatflughafen</small></div></div><div class="strip-cash"><small>Kontostand</small><b>'+e(money(own.cash))+'</b></div>'}
 moreButton.classList.toggle('active',['airports','finance','rank'].includes(view));
 $('#account').textContent=session?'Account':'Anmelden';
 $('#catalog-count').textContent=state?num(state.catalog_count)+' Airports':'Global';
 $('#hero-actions').innerHTML=state?.airline?'<span class="tag" style="border-left:3px solid '+e(state.airline.color)+'">'+e(state.airline.name)+' · '+e(state.airline.code)+' · '+e(code(state.hub))+'</span>':session?'<button class="primary" data-action="create">Eigene Airline gründen</button>':'<button class="primary" data-action="login">Jetzt einchecken</button>';
 document.querySelectorAll('[data-view]').forEach(x=>{x.classList.toggle('active',x.dataset.view===view);x.setAttribute('aria-pressed',String(x.dataset.view===view))});
 if(!session){content.innerHTML=preview();return}
 if(!state){content.innerHTML='<div class="panel">Operations Center wird geladen …</div>';return}
 if(view==='rank'){content.innerHTML=rankings();return}
 if(view==='airports'){content.innerHTML='<div class="panel"><h2>Airport Directory</h2><p class="muted">'+num(state.catalog_count)+' reale Flughäfen und Flugplätze. Fehlende Pistenwerte sperren die Nutzung im Spiel.</p><div id="airport-directory"></div><div id="airport-details"></div></div>';installAirportSearch($('#airport-directory'),a=>{$('#airport-details').innerHTML=airportCard(a)+'<div class="panel"><h3>Geeignete Flugzeugtypen</h3><p class="muted">Vereinfachte Spiel-Kompatibilität aus Flugplatzklasse, Pistenlänge, Belag und UL-Beschränkung · keine echte Betriebsfreigabe.</p><div class="list">'+models.filter(m=>fits(a,m)).map(m=>'<div class="row"><b>'+e(m.name)+'</b><span class="tag">'+m.seats+' Plätze</span></div>').join('')+'</div></div>';});return}
 if(view==='map'){content.innerHTML=mapHtml()+trafficList();initMap();return}
 if(!state.airline){content.innerHTML=noAirline();return}
 const a=state.airline;
 if(view==='fleet'){content.innerHTML='<div class="panel"><div class="section-title"><h2>Meine Flotte</h2><span class="tag">'+state.fleet.length+' Maschinen</span></div>'+fleetCards()+'</div><div class="panel"><div class="section-title"><h2>Flugzeugmarkt</h2><label class="market-toggle"><input type="checkbox" id="compatible-only"> Nur passende</label></div><p class="muted">Anschaffung und Leasing in Spiel-Euro. Nur kompatible Flugzeuge können am Heimatflugplatz stationiert werden.</p>'+marketCards()+'</div>';return}
 if(view==='routes'){content.innerHTML='<div class="panel"><div class="section-title"><h2>Umlaufplanung</h2><button class="primary" data-view="fleet">Flotte öffnen</button></div><p class="muted">Eine feste Rundreise pro Flugzeug, mit 1–4 täglichen Umläufen. Die Maschine kehrt immer zum Heimatflughafen zurück.</p></div>'+routeCards();return}
 if(view==='finance'){content.innerHTML='<div class="kpis">'+kpi('Kontostand',money(a.cash))+kpi('Einnahmen',money(a.revenue),'positive')+kpi('Ausgaben',money(a.expense))+kpi('Betriebsergebnis',money(a.revenue-a.expense),a.revenue>=a.expense?'positive':'negative')+'</div>'+ledger();return}
 content.innerHTML='<div class="kpis">'+kpi('Betriebsergebnis',money(a.revenue-a.expense),a.revenue>=a.expense?'positive':'negative')+kpi('Flugzeuge',state.fleet.length)+kpi('Aktive Umläufe',state.fleet.filter(f=>f.route).length)+kpi('Passagiere',num(a.passengers))+'</div><div class="grid2"><div>'+mapHtml()+'</div><div class="panel"><h2>Mein Heimatflughafen</h2>'+airportCard(state.hub)+'<p class="muted">Verwalte deine Fluggesellschaft über die Flotten- und Routenübersicht.</p><div class="actions"><button class="primary" data-view="fleet">Flotte</button><button class="secondary" data-view="routes">Routen</button></div><h3 style="margin-top:22px">Betriebsergebnis</h3><strong class="'+(a.revenue>=a.expense?'positive':'negative')+'" style="font-size:27px">'+e(money(a.revenue-a.expense))+'</strong></div></div>'+trafficList();initMap()
}
function interpolate(t,p,back){const rad=Math.PI/180,deg=180/Math.PI;const start=back?[t.lat2,t.lon2]:[t.lat1,t.lon1],end=back?[t.lat1,t.lon1]:[t.lat2,t.lon2];const vec=([lat,lon])=>[Math.cos(lat*rad)*Math.cos(lon*rad),Math.cos(lat*rad)*Math.sin(lon*rad),Math.sin(lat*rad)];const a=vec(start),b=vec(end);const omega=Math.acos(Math.max(-1,Math.min(1,a.reduce((n,x,i)=>n+x*b[i],0))));if(omega<.00001)return start;const v=a.map((x,i)=>x*Math.sin((1-p)*omega)/Math.sin(omega)+b[i]*Math.sin(p*omega)/Math.sin(omega));return [Math.atan2(v[2],Math.hypot(v[0],v[1]))*deg,Math.atan2(v[1],v[0])*deg];}
function drawFallbackMap(){
 const target=$('#map');if(!target||map)return;
 const xy=(lat,lon)=>[(lon+180)/360*1000,(90-lat)/180*500], traffic=state?.traffic||[];
 const all=traffic.flatMap(t=>[[t.lat1,t.lon1],[t.lat2,t.lon2]]).concat(state?.hub?[[state.hub.lat,state.hub.lon]]:[]);
 const px=all.map(p=>xy(...p));let viewBox='0 0 1000 500';
 if(px.length){let minx=Math.min(...px.map(p=>p[0])),maxx=Math.max(...px.map(p=>p[0])),miny=Math.min(...px.map(p=>p[1])),maxy=Math.max(...px.map(p=>p[1]));if(maxx-minx<500){const width=Math.min(1000,Math.max(145,maxx-minx+100,(maxy-miny+80)*1.5)),height=Math.min(500,Math.max(105,width*.75));viewBox=[Math.max(0,Math.min(1000-width,(minx+maxx-width)/2)),Math.max(0,Math.min(500-height,(miny+maxy-height)/2)),width,height].join(' ')}}
 const paths=traffic.map(t=>{const [a,b]=[xy(t.lat1,t.lon1),xy(t.lat2,t.lon2)],st=statusRoute(t,{turn:t.turnaround}),color=/^#[0-9a-f]{6}$/i.test(t.color)?t.color:'#68defc';
 let segments=[[]];for(let i=0;i<=30;i++){const p=xy(...interpolate(t,i/30,false)),seg=segments.at(-1),last=seg.at(-1);if(last&&Math.abs(last[0]-p[0])>500)segments.push([]);segments.at(-1).push(p)}
 let marker='';if(['Hinflug','Rückflug','Am Ziel · Turnaround'].includes(st.text)){const [x,y]=xy(...interpolate(t,st.pct,st.text==='Rückflug'));marker='<circle cx="'+x+'" cy="'+y+'" r="4" fill="'+color+'" stroke="#061120" stroke-width="1"/><circle cx="'+x+'" cy="'+y+'" r="8" fill="none" stroke="'+color+'" stroke-width=".8" opacity=".8"/>'}
 return segments.map(ps=>'<polyline points="'+ps.map(p=>p.join(',')).join(' ')+'" fill="none" stroke="'+color+'" stroke-width="1.5" vector-effect="non-scaling-stroke" stroke-dasharray="'+(st.text.startsWith('Geplant')?'4 5':'none')+'"/>').join('')+'<circle cx="'+a[0]+'" cy="'+a[1]+'" r="2" fill="'+color+'"/><circle cx="'+b[0]+'" cy="'+b[1]+'" r="2" fill="'+color+'"/>'+marker;}).join('');
 const hub=state?.hub?xy(state.hub.lat,state.hub.lon):null;
 target.innerHTML='<svg class="fallback-map-svg" role="img" aria-label="Simuliertes Routennetz" viewBox="'+viewBox+'" preserveAspectRatio="xMidYMid meet"><image href="./world.svg" width="1000" height="500"/>'+paths+(hub?'<circle cx="'+hub[0]+'" cy="'+hub[1]+'" r="3" fill="#eaffff" stroke="#51d5f8" stroke-width="1.4"/>':'')+'</svg><div class="fallback-map-label"><i></i> Übersichtskarte · Live-Verkehr</div>';
}
function initMap(){
 const target=$('#map');if(!target)return;
 if(!window.L){drawFallbackMap();return;}
 target.replaceChildren();map=L.map(target,{worldCopyJump:true,minZoom:2,scrollWheelZoom:false}).setView(mapView?.center||(state?.hub?[state.hub.lat,state.hub.lon]:[45,10]),mapView?.zoom||(state?.hub?5:3));
 mapLayer=L.layerGroup().addTo(map);
 let errors=0,loaded=false;
 const activeMap=map;
 const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:12,attribution:'&copy; OpenStreetMap contributors'});
 tiles.on('tileload',()=>loaded=true);
 tiles.on('tileerror',()=>{if(++errors>=4&&!loaded&&map===activeMap){setTimeout(()=>{if(map===activeMap&&!loaded){teardownMap();drawFallbackMap();}},300)}});
 tiles.addTo(map);
 drawTraffic();setTimeout(()=>map?.invalidateSize(),0);
}
function drawTraffic(){if(!map||!mapLayer){drawFallbackMap();return;}mapLayer.clearLayers();if(state?.hub)L.circleMarker([state.hub.lat,state.hub.lon],{radius:6,color:'#68defc',fillOpacity:1}).bindTooltip(e(labelAirport(state.hub))).addTo(mapLayer);for(const t of state?.traffic||[]){const st=statusRoute(t,{turn:t.turnaround});const color=/^#[0-9a-f]{6}$/i.test(t.color)?t.color:'#68defc';const points=Array.from({length:25},(_,i)=>interpolate(t,i/24,false));const segments=[[]];for(const p of points){const s=segments.at(-1),last=s.at(-1);if(last&&Math.abs(last[1]-p[1])>180)segments.push([]);segments.at(-1).push(p)}L.polyline(segments,{color,opacity:.65,weight:2,dashArray:st.text.startsWith('Geplant')?'5 5':null}).addTo(mapLayer);L.circleMarker([t.lat2,t.lon2],{radius:4,color,weight:2,fillOpacity:.65}).bindTooltip(e(t.destination_iata||t.destination)).addTo(mapLayer);
 if(st.text==='Hinflug'||st.text==='Rückflug'||st.text.includes('Turnaround')){const coords=interpolate(t,st.pct,st.text==='Rückflug');const icon=L.divIcon({className:'map-marker',html:'<span style="color:'+color+'">✈</span>',iconSize:[24,24]});L.marker(coords,{icon}).bindPopup('<b>'+e(t.airline)+'</b><br>'+e(t.registration)+' / '+e(t.model)+'<br>'+e(st.text)+' · '+Math.round(st.pct*100)+'%').addTo(mapLayer);}}}
function routeDialog(f){const m=f.model_info;let destination=null,quoteReady=false;
 show('Route planen · '+f.registration,'<form id="plan" class="form"><p><b>'+e(labelAirport(state.hub))+'</b> ⇄ Ziel wählen<br><span class="muted">'+e(m.name)+' · '+m.seats+' Plätze · '+num(m.range)+' km Spielreichweite</span></p><div id="route-airport"></div><div class="form-grid"><label>Preis je Strecke (€)<input type="number" min="5" max="2500" name="fare" required value="'+(m.class<=2?180:m.class===3?95:125)+'"></label><label>Umläufe pro Tag<select name="rounds"><option>1</option><option>2</option><option>3</option><option>4</option></select></label></div><label>Erster Abflug (UTC, optional; leer = in 1 Minute)<input name="departure" type="time"></label><div id="quote-box"></div><p class="form-error"></p><div class="actions"><button type="button" class="secondary" id="calc" disabled>Prognose</button><button type="submit" class="primary" id="dispatch" disabled>Route eröffnen</button></div></form>');
 const form=$('#plan'),calc=$('#calc'),dispatch=$('#dispatch'),box=$('#quote-box');
 const invalidate=()=>{quoteReady=false;dispatch.disabled=true;box.replaceChildren();if(destination)calc.disabled=false;};
 form.querySelectorAll('input[name],select').forEach(x=>x.oninput=invalidate);
 installAirportSearch($('#route-airport'),a=>{destination=a;invalidate()},{filter:a=>a.code!==state.hub.code&&fits(a,m)&&distanceKm(state.hub,a)>=10&&distanceKm(state.hub,a)<=m.range});
 const data=()=>{const d=new FormData(form);return{plane:f.id,destination:destination?.code,fare:Number(d.get('fare')),rounds:Number(d.get('rounds')),departure:d.get('departure')||null}};
 calc.onclick=async()=>{if(!destination||!form.reportValidity())return;calc.disabled=true;dispatch.disabled=true;const snapshot=JSON.stringify(data());try{const q=await cmd('quote',data());if(!form.isConnected||snapshot!==JSON.stringify(data()))return;quoteReady=true;box.innerHTML='<div class="quote"><div class="overline">MARKTPROGNOSE · JE UMLAUF</div><div class="route-stats" style="margin-top:8px"><div>Strecke<b>'+num(q.distance)+' km</b></div><div>Flugzeit<b>'+duration(q.duration)+'</b></div><div>Nachfrage / Tag<b>'+num(q.daily_demand)+'</b></div><div>Auslastung<b>'+num(q.occupancy)+' %</b></div><div>Passagiere / Richtung<b>'+q.pax+' / '+q.seats+'</b></div><div>Konkurrenzindex<b>'+num(q.rival_capacity)+'</b></div><div>Einnahmen<b>'+e(money(q.revenue))+'</b></div><div>Kosten<b>'+e(money(q.cost))+'</b></div><div>Gewinn<b>'+signed(q.profit)+'</b></div></div><p class="muted">Geschätzter marktüblicher Preis '+e(money(q.reference_fare))+' · Leasing '+e(money(q.lease_daily))+' / Tag (separat). Nachfrage, Preise und Mitbewerber verändern den tatsächlichen Ertrag.</p></div>';dispatch.disabled=false;errorIn(form,'')}catch(err){errorIn(form,fail(err))}finally{calc.disabled=false;}};
 form.onsubmit=async ev=>{ev.preventDefault();if(!quoteReady)return;dispatch.disabled=true;try{await cmd('route',data());view='routes';close();await refresh()}catch(err){errorIn(form,fail(err));dispatch.disabled=false;}};
}
function distanceKm(a,b){const r=Math.PI/180;const z=Math.sin((b.lat-a.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lon-a.lon)*r/2)**2;return Math.round(6371*2*Math.asin(Math.sqrt(Math.min(1,z))))}
function confirmAction(title,message,action,data){show(title,'<form class="form" id="confirm"><p>'+e(message)+'</p><p class="form-error"></p><button class="primary">Bestätigen</button></form>');const f=$('#confirm');f.onsubmit=async ev=>{ev.preventDefault();const b=f.querySelector('button');b.disabled=true;try{await cmd(action,data);close();await refresh()}catch(err){errorIn(f,fail(err));b.disabled=false;}}}
function renameDialog(f){show('Flugzeugname','<form class="form" id="rename"><label>Individueller Name<input name="name" maxlength="32" value="'+e(f.name)+'" placeholder="'+e(f.model_info.name)+'"></label><p class="form-error"></p><button class="primary">Speichern</button></form>');const form=$('#rename');form.onsubmit=async ev=>{ev.preventDefault();const button=form.querySelector('button');button.disabled=true;try{await cmd('rename',{plane:f.id,name:new FormData(form).get('name')});close();await refresh()}catch(err){errorIn(form,fail(err));button.disabled=false;}}}
document.addEventListener('click',ev=>{const target=ev.target.closest('button');if(!target||target.disabled)return;if(target.dataset.view){view=target.dataset.view;closeMore();render();window.scrollTo({top:0,behavior:'instant'});return}const action=target.dataset.action;if(!action)return;
 if(action==='login'){if(!api)return notice('Backend nicht erreichbar.');return login()}if(action==='create')return createAirline();if(action==='refresh')return refresh();if(!state?.airline)return;
 const m=modelById.get(target.dataset.model),f=state.fleet.find(x=>x.id===target.dataset.id);
 if(action==='buy'||action==='lease'){if(!m)return;return confirmAction(action==='buy'?'Flugzeug kaufen':'Flugzeug leasen',m.name+' · '+(action==='buy'?money(m.buy):money(m.lease)+' Startgebühr + '+money(m.daily)+' pro Tag')+' (Spielgeld).',action,{model:m.id});}
 if(!f)return;
 if(action==='route')return routeDialog(f);
 if(action==='rename')return renameDialog(f);
 if(action==='stop')return confirmAction('Umlauf beenden','Ein bereits gestarteter Rundflug wird noch beendet. Weitere Abflüge werden gestrichen.',action,{plane:f.id});
 if(action==='sell')return confirmAction(f.leased?'Leasing beenden':'Flugzeug verkaufen',f.leased?'Die Maschine wird zurückgegeben. Die Startgebühr wird nicht erstattet.':'Du erhältst '+money(Math.round(f.model_info.buy*.65))+' virtuellen Restwert.',action,{plane:f.id});
});
document.addEventListener('change',ev=>{if(ev.target.id==='compatible-only')document.querySelectorAll('.market-card').forEach(card=>{card.hidden=ev.target.checked&&card.dataset.compatible==='no'})});
document.addEventListener('error',ev=>{if(ev.target.matches?.('img[data-pic]'))ev.target.hidden=true},true);
if(photos.A21N||photos.BCS3||photos.E190){const p=photos.A21N||photos.BCS3||photos.E190;const img=$('.hero-img');img.style.backgroundImage='linear-gradient(90deg,#061321 5%,#061321c9 48%,#0a1a2c39 100%),url("'+p.url.replace('/330px-','/960px-')+'")';}
if(api){try{session=(await api.auth.getSession()).data.session;await refresh()}catch(err){notice(fail(err));render()}
 api.auth.onAuthStateChange((event,s)=>{if(event==='SIGNED_OUT'){session=null;state=null;close();render()}else if(event==='SIGNED_IN'&&s?.user?.id!==session?.user?.id){session=s;setTimeout(refresh,0)}})
}else{render();notice('NÄHEN-Login gerade nicht erreichbar.');}
setInterval(()=>{if(!document.hidden)drawTraffic()},15000);
setInterval(()=>{if(!document.hidden&&!modal.open&&session&&view!=='airports')void refresh()},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!modal.open&&session&&view!=='airports')void refresh()});
