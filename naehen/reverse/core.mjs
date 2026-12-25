export const DAY=86400000;
export const money=n=>new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR',maximumFractionDigits:2}).format(n);
export const iso=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
export const shift=(d,n)=>new Date(Date.parse(d)+n*DAY).toISOString().slice(0,10);
export const dateOf=s=>typeof s==='string'?s.slice(0,10):'';
export const stamp=s=>typeof s==='string'&&/(Z|[+-]\d\d:\d\d)$/.test(s)?Date.parse(s):NaN;
const countries=new Intl.DisplayNames(['de'],{type:'region'});
export const countryName=c=>{try{return countries.of(c)||c}catch{return c}};
export const flag=c=>/^[A-Z]{2}$/.test(c)?[...c].map(x=>String.fromCodePoint(127397+x.charCodeAt(0))).join(''):'🌐';
const simplify=s=>s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'');
const hubs='LHR LGW STN LTN MAN DUB CDG ORY AMS BRU FRA DUS CGN FMO DTM BRE HAM HAJ BER MUC ZRH BSL VIE PRG WAW BUD CPH ARN OSL HEL MAD BCN LIS OPO FCO MXP BGY ATH SOF OTP BEG IST SAW AYT TBS EVN BAK CAI SPX HRG SSH TUN RAK CMN ALG JED RUH DMM MED DOH DXB AUH SHJ MCT KWI BAH AMM TLV DEL BOM BLR HYD MAA COK CCJ TRV AMD GOI IXM CCU DAC KTM KHI LHE ISB MLE CMB SIN KUL BKK DMK HKT SGN HAN DAD PNH MNL CGK DPS TPE HKG CAN SZX PVG PEK PKX ICN NRT HND KIX NGO SYD MEL PER AKL JNB CPT ADD NBO DAR ZNZ KGL LOS ACC DSS BJL JFK EWR BOS IAD ORD MIA ATL LAX SFO SEA YYZ YUL YVR MEX CUN PTY BOG LIM SCL GRU GIG EZE'.split(' ');
const regionSets={Europe:'AL AD AT BE BA BG BY CH CY CZ DE DK EE ES FI FR GB GE GR HR HU IE IS IT LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS SE SI SK SM TR UA VA XK',Asia:'AE AF AM AZ BD BH BN BT CN HK ID IL IN IQ IR JO JP KG KH KP KR KW KZ LA LB LK MM MN MO MV MY NP OM PH PK PS QA SA SG SY TH TJ TL TM TW UZ VN YE',Oceania:'AU NZ FJ PG NC VU WS TO SB GU MP FM PW MH KI NR TV CK NU PF AS',Africa:'DZ AO BJ BW BF BI CM CV CF TD KM CG CD DJ EG GQ ER SZ ET GA GM GH GN GW CI KE LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW'};
export const regionOf=c=>Object.keys(regionSets).find(k=>regionSets[k].split(' ').includes(c))||'America';
export const distance=(a,b)=>{const r=Math.PI/180,p=(b[3]-a[3])*r,l=(b[4]-a[4])*r;return 6371*2*Math.asin(Math.min(1,Math.sqrt(Math.sin(p/2)**2+Math.cos(a[3]*r)*Math.cos(b[3]*r)*Math.sin(l/2)**2)))};
export function resolveDestination(input,airports){let q=simplify(input.trim()),code=input.trim().match(/^([a-z]{3})(?:\s*[-–·]|$)/i)?.[1]?.toUpperCase();if(code&&airports.some(a=>a[0]===code))return airports.filter(a=>a[0]===code);let byCountry=airports.filter(a=>simplify(countryName(a[2]))===q||simplify(a[2])===q);let byCity=airports.filter(a=>simplify(a[1])===q);let hits=byCountry.length?byCountry:byCity;return hits.sort((a,b)=>(a[5]==='l'?0:1)-(b[5]==='l'?0:1)||(hubs.includes(a[0])?0:1)-(hubs.includes(b[0])?0:1)).slice(0,3);}
export function candidateAirports(airports,target,region='world'){
 const t=target[0],exclude=new Set(target.map(a=>a[0])),eligible=airports.filter(a=>!exclude.has(a[0])&&(region==='world'||regionOf(a[2])===region));
 const byCode=new Map(eligible.map(a=>[a[0],a])),ranked=eligible.filter(a=>a[5]==='l'||hubs.includes(a[0])).sort((a,b)=>distance(a,t)-distance(b,t));
 const group=(r)=>ranked.filter(a=>regionOf(a[2])===r&&hubs.includes(a[0]));
 let ordered=region==='world'?[...ranked.filter(a=>hubs.includes(a[0])).slice(0,4),...['AUH','DXB','SHJ','IST','BOM','MAA','KUL','SIN','DOH','BKK','DEL','FRA'].map(c=>byCode.get(c)).filter(Boolean),...['Europe','Asia','Africa','America','Oceania'].flatMap(r=>group(r).slice(0,2)),...ranked.filter(a=>hubs.includes(a[0])),...ranked]:[...ranked.filter(a=>hubs.includes(a[0])),...ranked];
 return [...new Set(ordered.map(a=>a[0]))].map(c=>byCode.get(c));
}
export function normalize(data,{origins,destinations,start,end,max=Infinity,direct=false,airline=''}){
 return (Array.isArray(data?.results)?data.results:[]).flatMap(f=>{
  const from=f.origin_airport||f.origin,to=f.destination,dep=f.outbound_departure_local,arr=f.outbound_arrival_local;
  if(!origins.includes(from)||!destinations.includes(to)||f.return_date!=null||f.currency!=='EUR'||f.price_scope!=='per_adult'||!Number.isFinite(f.price)||f.price<=0||f.price>max||!iso(f.depart_date)||f.depart_date<start||f.depart_date>end||f.outside_requested_window===true||!Array.isArray(f.relaxed)||f.relaxed.length||(direct&&f.transfers!==0))return [];
  try{const u=new URL(f.book_url);if(u.origin!=='https://whentofly.io'||!u.pathname.startsWith('/book/'))return [];}catch{return [];}
  const carrier=String(f.airline_name||f.airline||'Unbekannt');if(airline&&!simplify(carrier+' '+(f.airline||'')).includes(simplify(airline)))return [];
  const fine=Number.isFinite(stamp(dep))&&Number.isFinite(stamp(arr))&&stamp(arr)>stamp(dep)&&dateOf(dep)===f.depart_date;
  return [{from,to,date:f.depart_date,dep:fine?dep:null,arr:fine?arr:null,price:f.price,carrier,carrierCode:f.airline||'',stops:Number.isInteger(f.transfers)?f.transfers:null,link:f.book_url,freshness:String(f.freshness||data.metadata?.freshness||'cached_indicators'),checked:f.price_checked_at||null,aircraft:typeof f.aircraft==='string'?f.aircraft:null}];
 });
}
export function itinerary(legs){return {legs,price:Math.round(legs.reduce((s,l)=>s+l.price,0)*100)/100,duration:legs.every(l=>l.dep&&l.arr)?stamp(legs.at(-1).arr)-stamp(legs[0].dep):Infinity};}
export function prepend(leg,route,maxHours,budget){
 const next=route.legs[0];if(leg.to!==next.from||!leg.arr||!next.dep||route.legs.some(l=>l.to===leg.from||l.from===leg.from))return null;
 const gap=(stamp(next.dep)-stamp(leg.arr))/3600000;if(!Number.isFinite(gap)||gap<6||gap>maxHours||route.price+leg.price>budget)return null;
 return itinerary([leg,...route.legs]);
}
export const uniqueRoutes=rows=>[...new Map(rows.sort((a,b)=>b.price-a.price).map(r=>[r.legs.map(l=>l.from+'>'+l.to+'@'+l.date+'@'+(l.dep||'')+'@'+l.carrier).join('|'),r])).values()].sort((a,b)=>a.price-b.price);
export const batches=(list,n=4)=>Array.from({length:Math.ceil(list.length/n)},(_,i)=>list.slice(i*n,(i+1)*n));
export function queryURL({origins,destinations,start,end,direct=false,verify=false}){
 if(origins.length<1||origins.length>4||destinations.length!==1||[...origins,...destinations].some(x=>!/^[A-Z]{3}$/.test(x))||!iso(start)||!iso(end)||Date.parse(end)-Date.parse(start)>31*DAY||end<start)throw Error('Ungültiger Suchbereich');
 const p=new URLSearchParams({from:origins.map(x=>'airport:'+x).join(','),to:'airport:'+destinations[0],earliest:start,latest:end,one_way:'true',fallback:'false',currency:'EUR',adults:'1',top_n:'12',ch:'out-naehen-reverse',sellers:'false'});if(direct)p.set('max_transfers','0');if(verify)p.set('verify','true');
 return 'https://whentofly.io/search?'+p;
}
