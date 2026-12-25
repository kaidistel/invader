// Prototype: read-only, bounded flight + hotel combination engine.
// No cache persisted. Never describes cached airfares as live or separate bookings as a package.
import './quality.js';
const Q=globalThis.TripQuality;
const day=86400000, iso=/^\d{4}-\d{2}-\d{2}$/;
const daypart=s=>typeof s==='string'&&iso.test(s.slice(0,10))?s.slice(0,10):null;
const positive=x=>typeof x==='number'&&Number.isFinite(x)&&x>0;
const https=s=>{try{return new URL(s).protocol==='https:'?s:null}catch{return null}};
// Explicit IATA destination-to-country map: unknown destinations are rejected rather than guessed.
const countries=Object.fromEntries(Object.entries({MA:'RAK AGA RBA FEZ CMN',TR:'IST SAW AYT',MT:'MLA',ES:'AGP BCN PMI SVQ MAD ALC VLC TFS LPA TFN',TN:'TUN DJE',EG:'CAI SPX HRG SSH',HU:'BUD',AL:'TIA',BG:'SOF',PT:'OPO FNC LIS FAO',GR:'ATH SKG HER',IT:'ROM FCO CIA MIL MXP LIN BGY NAP CTA VCE TSF BLQ PSA BRI',JO:'AMM',GE:'TBS',RS:'BEG',PL:'KRK WAW WMI GDN WRO KTW',GB:'LON LHR LGW STN LTN LCY SEN MAN EDI BHX BRS',IE:'DUB',LV:'RIX',LT:'VNO',CZ:'PRG',AT:'VIE',FR:'PAR CDG ORY BVA NCE MRS LYS',CY:'LCA PFO',MK:'SKP',AM:'EVN',IS:'KEF',NO:'OSL TRF',DK:'CPH',SE:'STO ARN NYO GOT',FI:'HEL',EE:'TLL',AE:'DXB AUH',OM:'MCT',QA:'DOH',SA:'JED',AZ:'BAK',US:'NYC JFK EWR LGA BOS',CA:'YTO YYZ YTZ',TH:'BKK DMK',IN:'DEL',ZA:'CPT',KE:'NBO',SN:'DSS',BE:'BRU CRL',NL:'AMS EIN',CH:'ZRH GVA BSL',RO:'OTP CLJ',HR:'ZAG SPU DBV',BA:'SJJ',ME:'TGD TIV',SK:'BTS',SI:'LJU',LU:'LUX',DE:'BER HAM FRA DUS CGN MUC FMO DTM BRE HAJ NUE STR'}).flatMap(([country,codes])=>codes.split(' ').map(code=>[code,country])));
const endpoint={hotel:'https://onebookingonline.com/mcp'};
export function profile(input){
 if(!input||typeof input!=='object'||!Array.isArray(input.airports))throw Error('Invalid profile');
 const mode=input.mode??'individual';if(!['individual','flights'].includes(mode))throw Error('Invalid search mode');
 if(input.openJaw!==undefined&&typeof input.openJaw!=='boolean')throw Error('Invalid airport flexibility');
 const p={mode,openJaw:mode==='flights'&&input.openJaw===true,start:input.start,end:input.end,destination:input.destination||'ANY',airports:[...new Set(input.airports)],min:Number(input.min),max:Number(input.max),budget:Number(input.budget),adults:Number(input.adults)};
 if(!iso.test(p.start)||!iso.test(p.end)||!Number.isFinite(Date.parse(p.start))||!Number.isFinite(Date.parse(p.end))||Date.parse(p.end)-Date.parse(p.start)>31*day||Date.parse(p.end)<=Date.parse(p.start)||p.airports.length<1||p.airports.length>12||p.airports.some(x=>!(/^[A-Z]{3}$/).test(x))||!Number.isInteger(p.min)||!Number.isInteger(p.max)||p.min<1||p.max<p.min||p.max>30||!positive(p.budget)||p.budget>100000||!(p.destination==='ANY'||Object.hasOwn(countries,p.destination))||!(p.mode==='flights'?[1,2].includes(p.adults):p.adults===1))throw Error('Invalid profile or unsupported occupancy');
 return p;
}
export function normalizeFlights(data,p){
 return (Array.isArray(data?.results)?data.results:[]).flatMap(f=>{
 const origin=f.origin_airport||f.origin;
 const checkIn=daypart(f.outbound_arrival_local),checkOut=daypart(f.return_departure_local),home=daypart(f.return_arrival_local),depart=daypart(f.outbound_departure_local);
 const nights=(Date.parse(checkOut)-Date.parse(checkIn))/day,total=Math.round(f.price*p.adults*100)/100;
 if(!checkIn||!checkOut||!home||!depart||depart!==f.depart_date||checkOut!==f.return_date||depart<p.start||home>p.end||nights<p.min||nights>p.max||nights!==f.nights_at_destination||!p.airports.includes(origin)||f.outside_requested_window===true||(f.return_origin_airport&&f.return_origin_airport!==f.destination)||(f.return_destination_airport&&f.return_destination_airport!==origin)||!Q.matchesDestination(p.destination,f.destination)||!f.city||!countries[f.destination]||f.currency!=='EUR'||f.price_scope!=='per_adult'||!positive(f.price)||(p.mode==='flights'?total>p.budget:total>=p.budget)||!Array.isArray(f.relaxed)||f.relaxed.length||!fareLink(f.book_url))return [];
 return [{origin,destination:f.destination,city:f.city,country:countries[f.destination],depart,home,checkIn,checkOut,nights,flightPrice:total,pricePerAdult:f.price,adults:p.adults,flightUrl:f.book_url,airline:f.airline_name||f.airline||'',flightFreshness:f.freshness||'cached_indicator',outboundStops:f.transfers??null,returnStops:f.return_transfers??null,outboundDeparture:f.outbound_departure_local,outboundArrival:f.outbound_arrival_local,returnDeparture:f.return_departure_local,returnArrival:f.return_arrival_local}];
 }).sort((a,b)=>a.flightPrice-b.flightPrice);
}
export function joinRoom(f,data,p){
 if(!data?.hotel||data.hotel.country_code!==f.country||data.check_in!==f.checkIn||data.check_out!==f.checkOut||data.occupancy?.adults!==p.adults||data.occupancy?.rooms!==1||data.occupancy?.children!==0)return [];
 return (Array.isArray(data.offers)?data.offers:[]).flatMap(r=>{
 const amount=r.price?.total?.amount,quoted=r.freshness?.quoted_at||data.freshness?.quoted_at;
 if(!Q.isPrivate(r)||r.availability?.status!=='available'||r.on_request!==false||r.price?.total?.currency!=='EUR'||!positive(amount)||r.freshness?.source!=='live'||!quoted||!Number.isFinite(Date.parse(quoted))||!https(r.booking_url)||r.occupancy?.adults!==p.adults||r.occupancy?.children!==0||r.occupancy?.rooms!==1)return [];
 const total=Math.round((f.flightPrice+amount)*100)/100;
 if(total>p.budget)return [];
 return [{...f,hotelName:data.hotel.name,room:r.room_name,hotelId:data.hotel.hotel_id,hotelPrice:amount,price:total,hotelUrl:r.booking_url,hotelSource:'OBO Travel',flightSource:'WhenToFly',hotelQuotedAt:quoted,hotelExpiresAt:r.deep_link_expires_at||data.offer_expires_at||new Date(Date.parse(quoted)+30*60000).toISOString(),taxesIncluded:r.price.taxes_included??null,feesIncluded:r.price.fees_included??null,priceNote:r.price.inclusions_note||'Local charges may apply',extraCharges:r.price.extra_charges||[],hotelLocation:{address:data.hotel.address,latitude:data.hotel.latitude,longitude:data.hotel.longitude},kind:'separate_bookings',priceStatus:'indicative_flight_live_room',meal:r.board}];
 });
}
async function rpcClient(url,fetcher,signal){
 let id=0,session='',protocol='2025-03-26';
 async function call(method,params,notify=false){
  const n=++id,headers={'Content-Type':'application/json','Accept':'application/json, text/event-stream'};
  if(session)headers['Mcp-Session-Id']=session;if(method!=='initialize')headers['MCP-Protocol-Version']=protocol;
  const r=await fetcher(url,{method:'POST',headers,body:JSON.stringify({jsonrpc:'2.0',method,params,...(notify?{}:{id:n})}),signal:signal?AbortSignal.any([signal,AbortSignal.timeout(22000)]):AbortSignal.timeout(22000)});
  if(!r.ok){await r.body?.cancel();throw Error('Provider HTTP '+r.status+(r.status===429?' · Retry-After '+(r.headers.get('retry-after')||'60')+' s':''))}session=r.headers.get('mcp-session-id')||session;
  if(notify){await r.body?.cancel();return}
  let data;
  if((r.headers.get('content-type')||'').includes('text/event-stream')){
   const reader=r.body.getReader(),decoder=new TextDecoder();let buf='';
   try{while(!data){const {done,value}=await reader.read();if(done)break;buf+=decoder.decode(value,{stream:true});if(buf.length>4000000)throw Error('Oversized response');const lines=buf.split(/\r?\n/);buf=lines.pop();for(const line of lines){if(!line.startsWith('data:'))continue;try{const m=JSON.parse(line.slice(5));if(m.id===n){data=m;break}}catch{}}}}finally{await reader.cancel().catch(()=>{})}
  }else data=await r.json();
  if(!data||data.error||!data.result||data.result.isError)throw Error('Provider RPC error');
  const result=data.result;if(method!=='tools/call')return result;
  if(result.structuredContent)return result.structuredContent;
  return JSON.parse(result.content.find(c=>c.type==='text').text);
 }
 const init=await call('initialize',{protocolVersion:protocol,capabilities:{},clientInfo:{name:'NaehenTravel-QA',version:'1.0'}});protocol=init.protocolVersion||protocol;await call('notifications/initialized',{},true);
 return (name,args)=>call('tools/call',{name,arguments:args});
}
export function flightArgs(p,g){
 // The source accepts up to four departure places in one batch. Keep the same
 // number of requests; use explicit airport IDs to avoid city/airport ambiguity.
 const airports=Q.airportsForDestination(p.destination);
 const to=p.destination==='ANY'?'anywhere':(airports.length?airports:[p.destination]).map(x=>'airport:'+x).join(',');
 return {from:g.map(x=>'airport:'+x).join(','),to,earliest:p.start,latest:p.end,min_days:p.min,max_days:p.max,trip_length:'nights',arrive_by_latest:true,fallback:false,currency:'EUR',adults:p.adults,top_n:12,sellers:false}}
const batches=(items,size)=>Array.from({length:Math.ceil(items.length/size)},(_,i)=>items.slice(i*size,(i+1)*size));
const selectors=xs=>xs.map(x=>'airport:'+x).join(',');
const shift=(date,n)=>new Date(Date.parse(date)+n*day).toISOString().slice(0,10);
const fareLink=s=>{try{return new URL(s).origin==='https://whentofly.io'&&new URL(s).pathname.startsWith('/book/')&&https(s)}catch{return false}};
// Same CORS GET endpoint as NÄHEN Reverse. No remote session handshake.
export function flightClient(fetcher=fetch,signal){
 let active=0,limited=false;const queue=[];
 function pump(){while(active<2&&queue.length){const j=queue.shift();if(signal?.aborted||limited){j.reject(Error(limited?'Provider HTTP 429':'Suche gestoppt'));continue}active++;j.work().then(j.resolve,j.reject).finally(()=>{active--;pump()})}}
 return args=>new Promise((resolve,reject)=>{
  queue.push({resolve,reject,work:async()=>{
   const params=new URLSearchParams(Object.entries({...args,ch:'out-naehen-travel'}).map(([k,v])=>[k,String(v)]));
   const deadline=AbortSignal.timeout(22000);
   const r=await fetcher('https://whentofly.io/search?'+params,{method:'GET',credentials:'omit',cache:'no-store',signal:signal?AbortSignal.any([signal,deadline]):deadline});
   if(!r.ok){if(r.status===429)limited=true;throw Error('Provider HTTP '+r.status)}
   const data=await r.json();if(!Array.isArray(data?.results))throw Error('Ungültige Flugantwort');
   return data;
  }});pump();
 });
}
// Flight indicators only determine the order of package checks, never their price or eligibility.
export function prioritizePackages(jobs,fares){
 const scores=new Map(),index=new Map();
 for(const j of jobs){const k=[j.origin,...j.w].join('|');if(!index.has(k))index.set(k,[]);index.get(k).push(j)}
 for(const f of fares)for(const j of index.get([f.origin,f.depart,f.home].join('|'))||[]){
  if(j.origin!==f.origin||!Q.matchesDestination(j.target[0],f.destination)||j.w[0]!==f.depart||j.w[1]!==f.home)continue;
  const old=scores.get(j)??Infinity;scores.set(j,Math.min(old,f.flightPrice));
 }
 return jobs.slice().sort((a,b)=>(scores.get(a)??Infinity)-(scores.get(b)??Infinity)||0);
}
export async function packageHints(input,{fetcher=fetch,signal,onBatch=()=>{}}={}){
 const p=profile({...input,mode:'flights',openJaw:false});
 const flight=flightClient(fetcher,signal),groups=batches(p.airports,4),fares=[];
 await Promise.allSettled(groups.map(async g=>{
  const data=await flight(flightArgs(p,g)),rows=normalizeFlights(data,{...p,airports:g});
  if(!signal?.aborted){fares.push(...rows);onBatch(fares.slice())}
 }));
 return fares;
}
function oneWayArgs(p,from,to,earliest,latest){
 return {from:selectors(from),to:to?selectors(to):'anywhere',earliest,latest,one_way:true,arrive_by_latest:true,fallback:false,currency:'EUR',adults:p.adults,top_n:12,sellers:false};
}
function oneWayRows(data,args){
 const origins=args.from.split(',').map(x=>x.slice(8)),destinations=args.to.split(',').map(x=>x.slice(8));
 return (Array.isArray(data?.results)?data.results:[]).map(f=>({...f,origin:f.origin_airport||f.origin})).filter(f=>{
  const dep=daypart(f.outbound_departure_local),arr=daypart(f.outbound_arrival_local);
  return f.return_date===null&&origins.includes(f.origin)&&(args.to==='anywhere'||destinations.includes(f.destination))&&dep&&arr&&dep===f.depart_date&&dep>=args.earliest&&dep<=args.latest&&(!args.arrive_by_latest||arr<=args.latest)&&Date.parse(f.outbound_departure_local)<Date.parse(f.outbound_arrival_local)&&f.outside_requested_window!==true&&Array.isArray(f.relaxed)&&!f.relaxed.length&&f.currency==='EUR'&&f.price_scope==='per_adult'&&positive(f.price)&&fareLink(f.book_url);
 });
}
function openJawPairs(p,outbounds,returns){
 const homebound=new Map();
 for(const r of returns){if(!homebound.has(r.origin))homebound.set(r.origin,[]);homebound.get(r.origin).push(r)}
 const pairs=[];
 for(const a of outbounds)for(const b of homebound.get(a.destination)||[]){
  // Same airport at the destination: don't imply a ground transfer there.
  if(a.origin===b.destination||!p.airports.includes(a.origin)||!p.airports.includes(b.destination)||!Q.matchesDestination(p.destination,a.destination)||!countries[a.destination]||!a.city)continue;
  const checkIn=daypart(a.outbound_arrival_local),checkOut=b.depart_date,home=daypart(b.outbound_arrival_local),nights=(Date.parse(checkOut)-Date.parse(checkIn))/day;
  const pricePerAdult=Math.round((a.price+b.price)*100)/100,price=Math.round((a.price+b.price)*p.adults*100)/100;
  if(nights<p.min||nights>p.max||home>p.end||price>p.budget||Date.parse(a.outbound_arrival_local)>=Date.parse(b.outbound_departure_local))continue;
  pairs.push({origin:a.origin,destination:a.destination,returnAirport:b.destination,city:a.city,country:countries[a.destination],depart:a.depart_date,home,checkIn,checkOut,nights,adults:p.adults,pricePerAdult,flightPrice:price,price,flightUrl:a.book_url,returnFlightUrl:b.book_url,airline:a.airline_name||a.airline||'',returnAirline:b.airline_name||b.airline||'',flightFreshness:'cached_indicator',outboundStops:a.transfers??null,returnStops:b.transfers??null,outboundDeparture:a.outbound_departure_local,outboundArrival:a.outbound_arrival_local,returnDeparture:b.outbound_departure_local,returnArrival:b.outbound_arrival_local,openJaw:true});
 }
 return pairs.sort((a,b)=>a.price-b.price);
}
async function flightOnly(p,{fetcher,onResult,onProgress,signal}){
 const started=performance.now(),deadline=AbortSignal.timeout(30000),abort=signal?AbortSignal.any([signal,deadline]):deadline;
 const flight=flightClient(fetcher,abort),groups=batches(p.airports,4),homeGroups=batches(p.airports,4);
 const results=[],errors=[],seen=new Set();let firstMs=null,limited=false,checked=0,total=groups.length;
 const flexible=p.openJaw&&p.airports.length>1&&shift(p.start,p.min)<=p.end;
 const airportList=Q.airportsForDestination(p.destination);
 const targets=p.destination==='ANY'?null:(airportList.length?airportList:[p.destination]);
 const progress=()=>onProgress({phase:'flight',flightCandidates:results.length,batchesChecked:checked,batchesTotal:total,hotelSearches:0});
 function emit(f){if(abort.aborted)return;const key=[f.origin,f.destination,f.returnAirport||f.origin,f.outboundDeparture,f.returnDeparture,f.flightUrl,f.returnFlightUrl].join('|');if(seen.has(key))return;seen.add(key);const r={...f,kind:'flight_only',priceStatus:'indicative_flight',flightSource:'WhenToFly',price:f.flightPrice};if(firstMs===null)firstMs=Math.round(performance.now()-started);results.push(r);onResult(r)}
 async function request(args,receive){
  try{if(abort.aborted||limited)return [];const data=await flight(args);if(['partial','unfinished'].includes(data.metadata?.completeness?.status))errors.push('Unvollständige Flugantwort');return receive(data)??[]}
  catch(e){if(/429|RATE_LIMITED/i.test(String(e.message)))limited=true;errors.push(String(e.message).slice(0,250));return []}
  finally{checked++;progress()}
 }
 // Stream regular returns immediately. Extra fares are batched by direction rather than by airport pair.
 const regular=Promise.all(groups.map(g=>request(flightArgs(p,g),data=>{for(const f of normalizeFlights(data,{...p,airports:g}))emit(f)})));
 async function expanded(){
  if(!flexible)return;
  total+=groups.length+(targets?batches(targets,4).length:1)*homeGroups.length;progress();
  const outbound=Promise.all(groups.map(g=>{
   const args=oneWayArgs(p,g,targets,p.start,shift(p.end,-p.min));
   return request(args,data=>oneWayRows(data,args));
  })).then(rows=>rows.flat().filter(f=>countries[f.destination]&&!p.airports.includes(f.destination)&&f.price*p.adults<p.budget));
  function getReturns(targetAirports,earliest,latest,departureOnly=false){
   return Promise.all(batches(targetAirports,4).flatMap(g=>homeGroups.map(home=>{
    const args=oneWayArgs(p,g,home,earliest,latest);if(departureOnly)args.arrive_by_latest=false;
    return request(args,data=>oneWayRows(data,args));
   }))).then(rows=>rows.flat());
  }
  let ins;
  if(targets)ins=getReturns(targets,shift(p.start,p.min),p.end);
  const outs=await outbound;
  if(!ins){
   // Anywhere discovery stays bounded: check the four cheapest distinct arrival airports.
   const chosen=[...new Set(outs.slice().sort((a,b)=>a.price-b.price).map(f=>f.destination))].slice(0,4);
   if(!chosen.length||abort.aborted||limited){total-=homeGroups.length;progress();return}
   ins=getReturns(chosen,shift(p.start,p.min),p.end);
  }
  const returns=await ins;
  let pairs=openJawPairs(p,outs,returns);
  if(!pairs.length&&targets&&outs.length&&p.min===p.max&&!abort.aborted&&!limited){
   // Multi-route boards give one cheapest date per route. For fixed stays try the exact
   // return date of the cheapest outbound if the wide return window missed it.
   const best=outs.slice().sort((a,b)=>a.price-b.price)[0],date=shift(daypart(best.outbound_arrival_local),p.min);
   if(date!==shift(p.start,p.min)||date!==p.end){
    total+=homeGroups.length;progress();
    const matching=await getReturns([best.destination],date,date,true);
    pairs=openJawPairs(p,outs,matching.filter(f=>f.depart_date===date));
   }
  }
  for(const f of pairs.slice(0,24))emit(f);
 }
 await Promise.all([regular,expanded()]);
 return {results:results.sort((a,b)=>a.price-b.price),flightCandidates:results.length,hotelSearches:0,hotelCalls:0,firstMs,totalMs:Math.round(performance.now()-started),errors,limited,partial:true,batchesChecked:checked,batchesTotal:total};
}
export async function search(input,{fetcher=fetch,onResult=()=>{},onProgress=()=>{},signal}={}){
 const p=profile(input);if(p.mode==='flights')return flightOnly(p,{fetcher,onResult,onProgress,signal});
 const errors=[],flights=[],results=[],started=performance.now();
 const deadline=AbortSignal.timeout(55000),abort=signal?AbortSignal.any([signal,deadline]):deadline;
 let first=null,limited=false,hotelSearches=0,hotelCalls=0;const attempted=[];
 const flight=flightClient(fetcher,abort);let hotelPromise;const hotel=async(name,args)=>(await (hotelPromise??=rpcClient(endpoint.hotel,fetcher,abort)))(name,args);
 const groups=[];for(let i=0;i<p.airports.length;i+=4)groups.push(p.airports.slice(i,i+4));
 const seen=new Set(),pending=[];
 const economical=new Set('WAW KRK BUD SOF TIA BEG SKP IST SAW AYT RAK AGA TUN RIX VNO OTP CLJ'.split(' '));const premium=new Set('LON DUB OSL CPH ZRH GVA AMS PAR NYC BOS'.split(' '));
 // Ranking heuristic only: no invented accommodation price is ever shown.
 const rank=f=>f.flightPrice+(premium.has(f.destination)?75:economical.has(f.destination)?-25:10)*f.nights/3;
 async function hotelCall(name,args){if(limited||abort.aborted||hotelCalls>=9)throw Error('Hotel search budget exhausted');hotelCalls++;return hotel(name,args)}
 function failed(e){if(/429|RATE_LIMITED/i.test(String(e.message)))limited=true;errors.push(String(e.message).slice(0,250))}
 async function inspect(f){
  try{
   if(limited||abort.aborted)return;
   hotelSearches++;const trace={destination:f.destination,hotelSummaries:0,privateSummaries:0,roomChecks:0};attempted.push(trace);onProgress({phase:'hotel',city:f.city,flightCandidates:flights.length,hotelSearches});
   const h=await hotelCall('search_hotels',{destination:f.city,country:f.country,check_in:f.checkIn,check_out:f.checkOut,adults:1,rooms:1,currency:'EUR',max_total_price:p.budget-f.flightPrice,sort:'price',limit:20});
   if(h.country!==f.country||h.ambiguous_destination?.some(x=>x.country_code===f.country)||String(h.destination||'').normalize('NFKC').toLowerCase()!==f.city.normalize('NFKC').toLowerCase()||h.check_in!==f.checkIn||h.check_out!==f.checkOut||h.occupancy?.adults!==1||h.occupancy?.rooms!==1)throw Error('Unconfirmed destination/stay: '+f.city);
   const hotels=(h.results||[]).filter(x=>x.hotel_id&&positive(x.total_price)&&x.currency==='EUR'&&x.total_price+f.flightPrice<=p.budget);
   const privateSummary=x=>Q.isPrivate({room_name:x.cheapest_offer_summary?.room});
   const choices=hotels.filter(x=>privateSummary(x)||!/(hostel|dorm|ostello|dortoir|auberge de jeunesse)/i.test(x.name||'')).sort((a,b)=>Number(privateSummary(b))-Number(privateSummary(a))||a.total_price-b.total_price).slice(0,1);trace.hotelSummaries=hotels.length;trace.privateSummaries=hotels.filter(privateSummary).length;
   for(const x of choices){
    if(limited||abort.aborted)break;
    try{trace.roomChecks++;const detail=await hotelCall('get_hotel_offers',{hotel_id:x.hotel_id,check_in:f.checkIn,check_out:f.checkOut,adults:1,rooms:1,currency:'EUR'});
     if(detail.hotel?.hotel_id!==x.hotel_id)throw Error('Hotel mismatch');
     for(const r of joinRoom(f,detail,p).sort((a,b)=>a.price-b.price).slice(0,1)){
      if(first===null)first=Math.round(performance.now()-started);results.push(r);onResult(r);
     }
    }catch(e){failed(e)}
   }
  }catch(e){failed(e)}
 }
 function launch(f){seen.add(f.destination);pending.push(inspect(f))}
 await Promise.allSettled(groups.map(async g=>{
  try{
   const data=await flight(flightArgs(p,g));if(['partial','unfinished'].includes(data.metadata?.completeness?.status))errors.push('Unvollständige Flugantwort');
   const rows=normalizeFlights(data,{...p,airports:g});flights.push(...rows);onProgress({phase:'flight',flightCandidates:flights.length,hotelSearches});
   if(!pending.length&&rows.length&&!limited&&!abort.aborted){const early=rows.filter(f=>economical.has(f.destination)).sort((a,b)=>rank(a)-rank(b))[0];if(early)launch(early)}
  }catch(e){failed(e)}
 }));
 for(const f of flights.sort((a,b)=>rank(a)-rank(b))){
  if(pending.length>=4||limited||abort.aborted)break;
  if(!seen.has(f.destination))launch(f);
 }
 await Promise.allSettled(pending);
 return {results:results.sort((a,b)=>a.price-b.price),flightCandidates:flights.length,hotelSearches,firstMs:first,totalMs:Math.round(performance.now()-started),errors,limited,partial:true,attempted,hotelCalls};
}
