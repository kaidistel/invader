// Live park data panel. Read-only, no simulated values.
(()=>{
const parks={"phantasialand":"Phantasialand","europa-park":"Europa-Park","movie-park-germany":"Movie Park","walibi-holland":"Walibi Holland"};
const byId=id=>document.getElementById(id);
function el(tag,txt){const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;return n}
let loading=false;
async function refresh(){
 if(loading||typeof client==="undefined"||!client)return;
 const {data:sessionData}=await client.auth.getSession();if(!sessionData?.session)return;
 loading=true;
 const park=byId("livePark").value,button=byId("liveRefresh"),status=byId("liveStatus"),list=byId("liveRides");button.disabled=true;list.replaceChildren();status.textContent="Daten werden geladen …";
 try{
  const sync=await client.functions.invoke("park-forecast-refresh",{body:{park}});
  const {data,error}=await client.from("forecast_samples").select("ride_id,ride_name,observed_at,wait_minutes,is_open").eq("park",park).order("observed_at",{ascending:false}).limit(1500);
  if(error)throw error;
  const rows=[...new Map([...data].reverse().map(r=>[r.ride_id,r])).values()].sort((a,b)=>a.ride_name.localeCompare(b.ride_name,"de"));
  const now=Date.now(),fresh=r=>now-Date.parse(r.observed_at)<=600000&&Date.parse(r.observed_at)<=now+60000;
  status.textContent=(sync.error?"Live-Abfrage nicht erreichbar. ":"")+(rows.length?rows.filter(fresh).length+" aktuelle Meldungen · "+rows.length+" bekannte Attraktionen":"Keine Messwerte verfügbar.");
  for(const r of rows){
   const line=el("div");line.className="line";const left=el("div");left.append(el("strong",r.ride_name),el("small","Stand: "+new Date(r.observed_at).toLocaleString("de-DE",{timeZone:"Europe/Berlin"})));left.lastChild.style.display="block";const right=el("strong",!fresh(r)?"Veraltet":!r.is_open?"Geschlossen":r.wait_minutes===null?"Unbekannt":r.wait_minutes+" Min.");line.append(left,right);list.append(line);
  }
 }catch{status.textContent="Daten konnten nicht geladen werden."}finally{loading=false;button.disabled=false;if(byId("livePark").value!==park)refresh()}
}
function init(){
 const area=byId("accountArea");if(!area)return;const panel=el("section");panel.className="panel";panel.style.margin="16px 0";panel.append(el("h2","Live-Daten · Queue-Times"),el("p","Originale Parkmeldungen, getrennt von der Demo. Keine historischen Quoten ohne ausreichende Datengrundlage."));
 const controls=el("div");controls.className="tabs";const select=el("select");select.id="livePark";select.setAttribute("aria-label","Freizeitpark");for(const [id,name]of Object.entries(parks)){const o=el("option",name);o.value=id;select.append(o)}const button=el("button","Live-Daten aktualisieren");button.id="liveRefresh";button.type="button";controls.append(select,button);panel.append(controls);const status=el("p","Melde dich an und aktualisiere die Messwerte.");status.id="liveStatus";status.setAttribute("role","status");const list=el("div");list.id="liveRides";panel.append(status,list);const credit=el("a","Powered by Queue-Times.com");credit.href="https://queue-times.com/";panel.append(credit);const hero=area.querySelector(".hero");if(hero)hero.after(panel);else area.prepend(panel);button.onclick=refresh;select.onchange=refresh;
 if(typeof client!=="undefined"&&client){client.auth.onAuthStateChange((_event,session)=>{if(session)setTimeout(refresh,0);else list.replaceChildren()});refresh();setInterval(()=>{if(!document.hidden&&!area.hidden)refresh()},300000)}
}
init();
})();