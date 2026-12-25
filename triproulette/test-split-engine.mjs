import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {profile,normalizeFlights,joinRoom,search,prioritizePackages,packageHints} from './split-engine.mjs';
const p=profile({airports:['DUS','FRA','AMS'],start:'2026-12-01',end:'2026-12-31',min:3,max:4,budget:350,adults:1,destination:'ANY'});
const raw={origin:'FRA',destination:'MIL',city:'Milan',price:72,currency:'EUR',price_scope:'per_adult',depart_date:'2026-12-05',return_date:'2026-12-08',outbound_departure_local:'2026-12-05T09:15:00+01:00',outbound_arrival_local:'2026-12-05T10:25:00+01:00',return_departure_local:'2026-12-08T07:00:00+01:00',return_arrival_local:'2026-12-08T08:20:00+01:00',nights_at_destination:3,relaxed:[],book_url:'https://whentofly.io/book/flight'};
const f=normalizeFlights({results:[raw]},p)[0];assert.equal(f.checkIn,'2026-12-05');assert.equal(normalizeFlights({results:[{...raw,origin:'BER'},{...raw,relaxed:['dates']},{...raw,currency:'USD'},{...raw,return_arrival_local:'2027-01-01T10:00:00+01:00'}]},p).length,0);
const occupancy={adults:1,rooms:1,children:0},room={room_name:'Double room - Single use - Economy',availability:{status:'available'},on_request:false,price:{total:{amount:222.62,currency:'EUR'}},freshness:{source:'live',quoted_at:'2026-11-29T22:19:40Z'},booking_url:'https://example.com/hotel',occupancy};
const detail={hotel:{name:'Test Hotel',country_code:'IT'},check_in:f.checkIn,check_out:f.checkOut,occupancy,offers:[room,{...room,room_name:'Bed in 6-bed dormitory'},{...room,room_name:'Standard'},{...room,on_request:true},{...room,freshness:{source:'cached'}},{...room,price:{total:{amount:500,currency:'EUR'}}}]};
const rows=joinRoom(f,detail,p);assert.equal(rows.length,1);assert.equal(rows[0].price,294.62);assert.equal(rows[0].priceStatus,'indicative_flight_live_room');assert.equal(joinRoom(f,{...detail,check_in:'2026-12-06'},p).length,0);assert.equal(joinRoom(f,{...detail,hotel:{name:'Test Hotel',country_code:'US'}},p).length,0);assert.throws(()=>profile({...p,adults:2}));console.log('Split engine privacy, date, budget and price provenance checks passed');
if(process.argv.includes('--live')){
 const r=await search({...p,airports:['DUS','AMS','FMO','CGN','DTM','HAJ','BRE','HAM','FRA']},{onResult:x=>console.log('MATCH '+JSON.stringify({destination:x.destination,origin:x.origin,hotel:x.hotelName,room:x.room,flight:x.flightPrice,stay:x.hotelPrice,total:x.price,priceStatus:x.priceStatus}))});
 console.log('SPLIT_ENGINE_BENCHMARK '+JSON.stringify({firstMs:r.firstMs,totalMs:r.totalMs,flightCandidates:r.flightCandidates,hotelSearches:r.hotelSearches,results:r.results.length,errors:r.errors,attempted:r.attempted,hotelCalls:r.hotelCalls}));assert.ok(r.results.length,'No qualifying flight + private room candidate');
}

const fp=profile({...p,mode:'flights',adults:2,budget:144});assert.equal(normalizeFlights({results:[raw]},fp)[0].flightPrice,144);assert.equal(normalizeFlights({results:[raw]},{...fp,budget:143.99}).length,0);assert.throws(()=>profile({...p,mode:'unknown'}));
const requests=[],out=[];
function argsOf(url,opt){
 const u=new URL(url);assert.equal(u.origin+u.pathname,'https://whentofly.io/search');assert.equal(opt.method,'GET');assert.equal(u.searchParams.get('ch'),'out-naehen-travel');
 const a=Object.fromEntries(u.searchParams);
 for(const k of ['adults','min_days','max_days','top_n'])if(k in a)a[k]=Number(a[k]);
 for(const k of ['one_way','arrive_by_latest','fallback','sellers'])if(k in a)a[k]=a[k]==='true';
 return a;
}

const stub=async(url,opt)=>{const a=argsOf(url,opt);requests.push(a);assert.equal(a.adults,2);assert.equal(a.to,'airport:MXP,airport:LIN,airport:BGY');return Response.json({results:[raw,raw,{...raw,price:200},{...raw,destination:'LON'}]})};
const flightResult=await search({...fp,destination:'MIL',airports:['DUS','FRA','AMS','CGN','HAM']},{fetcher:stub,onResult:r=>out.push(r)});
assert.equal(flightResult.hotelCalls,0);assert.equal(flightResult.hotelSearches,0);assert.equal(requests.length,2);assert.equal(out.length,1);assert.equal(out[0].kind,'flight_only');assert.equal(out[0].price,144);assert.equal(out[0].hotelPrice,undefined);assert.equal(flightResult.results.length,1);console.log('Flight-only mode: no hotel requests, batched airports, exact destination, total budget, deduplication and price labels passed');
// Check the full filter twice: keep real airport codes at the provider
// boundary and don't drop them again before the cards are rendered.
const js=readFileSync(new URL('./split-ui.js',import.meta.url),'utf8');
const validateUI=new Function('Q',js.slice(js.indexOf('const https='),js.indexOf('function link('))+js.slice(js.indexOf('function valid('),js.indexOf('function expiry('))+'return valid;')(globalThis.TripQuality);
const cases=[
 {city:'MIL',airports:['MXP','LIN','BGY'],bad:'FCO',name:'Milan'},
 {city:'LON',airports:['LHR','LGW','STN','LTN','LCY','SEN'],bad:'MAN',name:'London'},
 {city:'CAI',airports:['CAI','SPX'],bad:'HRG',name:'Cairo'}
];
for(const {city,airports,bad,name} of cases){
 const pf={...fp,destination:city};
 const cards=[],queries=[];
 const fixture=(destination)=>({...raw,city:name,destination,book_url:'https://whentofly.io/book/'+destination});
 const input=[...airports.map(fixture),fixture(bad),{...fixture(airports[0]),relaxed:['dates']}];
 const adapter=async(url,opt)=>{queries.push(argsOf(url,opt));return Response.json({results:input});};
 const report=await search(pf,{fetcher:adapter,onResult:x=>cards.push(x)});
 assert.equal(queries.length,1,city+' must use one request per origin batch');
 assert.equal(queries[0].to,airports.map(x=>'airport:'+x).join(','));
 assert.deepEqual(report.results.map(x=>x.destination),airports);
 assert.deepEqual(cards.filter(x=>validateUI(x,pf)).map(x=>x.destination),airports);
 assert.equal(validateUI({...cards[0],destination:bad},pf),false);
 assert.equal(normalizeFlights({results:input},{...pf,destination:airports.at(-1)}).length,1);
}
console.log('City airport tests passed: Milan, London and Cairo; server and UI, preserving actual airports');
if(process.argv.includes('--flights-live')){
 const start=new Date(Date.now()+86400000).toISOString().slice(0,10),end=new Date(Date.now()+30*86400000).toISOString().slice(0,10);
 const r=await search({...p,start,end,mode:'flights',airports:['DUS','AMS','FMO','CGN','DTM','HAJ','BRE','HAM','FRA']});
 assert.equal(r.hotelCalls,0);assert.ok(r.results.length,'No qualifying flight-only results');console.log('FLIGHT_ONLY_BENCHMARK '+JSON.stringify({firstMs:r.firstMs,totalMs:r.totalMs,results:r.results.length,hotelCalls:r.hotelCalls,batchesChecked:r.batchesChecked,errors:r.errors,cheapest:r.results[0].price,origin:r.results[0].origin,destination:r.results[0].destination}));
}

const flexible={...fp,destination:'CAI',airports:['DUS','CGN','DTM','HAJ'],openJaw:true,start:'2027-01-08',end:'2027-01-13',min:2,max:2,budget:200};
const leg=(origin,destination,dep,arr,price,id)=>({origin,destination,city:destination==='CAI'?'Cairo':'Sphinx',depart_date:dep.slice(0,10),return_date:null,outbound_departure_local:dep,outbound_arrival_local:arr,price,currency:'EUR',price_scope:'per_adult',relaxed:[],book_url:'https://whentofly.io/book/'+id});
const inbound=[
 leg('CAI','CGN','2027-01-10T18:00+02:00','2027-01-10T21:30+01:00',42,'back-cgn'),
 leg('SPX','DUS','2027-01-11T18:00+02:00','2027-01-11T21:30+01:00',41,'back-dus'),
 leg('CAI','DUS','2027-01-10T18:00+02:00','2027-01-10T21:30+01:00',29,'regular-only'),
 leg('CAI','BER','2027-01-10T18:00+02:00','2027-01-10T21:30+01:00',10,'unselected'),
 leg('CAI','HAJ','2027-01-09T18:00+02:00','2027-01-09T21:30+01:00',10,'wrong-stay'),
 leg('SPX','HAJ','2027-01-11T18:00+02:00','2027-01-11T21:30+01:00',95,'over-budget'),
 leg('SPX','DTM','2027-01-11T18:00+02:00','2027-01-11T21:30+01:00',20,'wrong-airport')
];
const outbound=[
 leg('DUS','CAI','2027-01-08T08:00+01:00','2027-01-08T13:00+02:00',40,'out-dus'),
 leg('DTM','SPX','2027-01-08T22:00+01:00','2027-01-09T03:00+02:00',32,'out-dtm'),
 {...leg('HAJ','CAI','2027-01-08T08:00+01:00','2027-01-08T13:00+02:00',5,'relaxed'),outside_requested_window:true}
];
const ordinary={...raw,origin:'DUS',destination:'CAI',city:'Cairo',depart_date:'2027-01-08',return_date:'2027-01-10',nights_at_destination:2,outbound_departure_local:'2027-01-08T09:00+01:00',outbound_arrival_local:'2027-01-08T14:00+02:00',return_departure_local:'2027-01-10T11:00+02:00',return_arrival_local:'2027-01-10T15:00+01:00'};
const seenArgs=[];
const fareStub=async(url,opt)=>{
 const a=argsOf(url,opt);seenArgs.push(a);
 const results=!a.one_way?[ordinary]:a.from.includes('airport:CAI')?inbound:outbound;
 return Response.json({results:[...results,...results]});
};
for(const destination of ['CAI','ANY']){
 seenArgs.length=0;
 const r=await search({...flexible,destination},{fetcher:fareStub});
 assert.equal(r.results.length,3);assert.equal(r.batchesChecked,r.batchesTotal);assert.equal(seenArgs.length,3,'batches by direction, not by airport pair');
 const mixed=r.results.filter(x=>x.openJaw);
 assert.deepEqual(mixed.map(x=>[x.origin,x.destination,x.returnAirport,x.price]),[['DTM','SPX','DUS',146],['DUS','CAI','CGN',164]]);
 for(const f of mixed){assert.equal(validateUI(f,{...flexible,destination}),true);assert.equal(validateUI({...f,returnAirport:'BER'},flexible),false)}
 assert.equal(mixed[0].nights,2);assert.equal(mixed[0].checkIn,'2027-01-09');assert.equal(mixed[0].returnFlightUrl,'https://whentofly.io/book/back-dus');
}
for(const input of [{...flexible,openJaw:false},{...flexible,airports:['DUS']}]){
 seenArgs.length=0;assert.equal((await search(input,{fetcher:fareStub})).results.length,1);assert.equal(seenArgs.length,1);
}
assert.equal(profile({...p,openJaw:true}).openJaw,false,'unchanged hotel mode');
console.log('Open jaw: CAI/SPX, both directions, independent airports, two links, dates, party budget, dedupe, and opt-out passed');
const fallbackArgs=[];
const fallback=await search(flexible,{fetcher:async(url,opt)=>{
 const args=argsOf(url,opt);fallbackArgs.push(args);
 if(!args.one_way||args.from.startsWith('airport:DUS'))return fareStub(url,opt);
 const results=args.earliest===args.latest?[inbound[1]]:[];
 return Response.json({results});
}});
assert.equal(fallback.results.filter(x=>x.openJaw).length,1);
assert.deepEqual(fallbackArgs.map(x=>x.one_way??false),[false,true,true,true]);
assert.equal(fallbackArgs.at(-1).earliest,'2027-01-11');
assert.equal(fallbackArgs.at(-1).latest,'2027-01-11');
assert.equal(fallbackArgs.at(-1).arrive_by_latest,false);
assert.equal(fallback.batchesChecked,fallback.batchesTotal);
console.log('Open jaw: bounded exact-night fallback passed');

const jobs=[{origin:'FMO',target:['CAI'],w:['2027-01-08','2027-01-10']},{origin:'DUS',target:['CAI'],w:['2027-01-08','2027-01-10']},{origin:'DUS',target:['LON'],w:['2027-01-08','2027-01-10']}];
const hints=await packageHints({...flexible,airports:['DUS','FMO'],adults:1},{fetcher:fareStub});
assert.deepEqual(prioritizePackages(jobs,hints),[jobs[1],jobs[0],jobs[2]]);
assert.equal(prioritizePackages(jobs,[]).length,jobs.length);
assert.equal(normalizeFlights({results:[{...ordinary,return_destination_airport:'FMO'}]},flexible).length,0);
assert.deepEqual(normalizeFlights({results:[{...ordinary,outside_requested_window:true}]},flexible),[]);
let inFlight=0,peak=0;
const cap=await search({...flexible,openJaw:false,airports:['DUS','FMO','AMS','CGN','DTM','HAJ','BRE','HAM','FRA']},{fetcher:async(url,opt)=>{argsOf(url,opt);peak=Math.max(peak,++inFlight);await new Promise(r=>setTimeout(r,10));inFlight--;return Response.json({results:[],metadata:{completeness:{status:'partial'}}})}});
assert.equal(peak,2);assert.equal(cap.errors.length,3);assert.equal(cap.batchesChecked,3);console.log('Direct GET, bounded concurrency, partial response and package priority checks passed');
const individualCalls=[];
const now=new Date().toISOString();
const solo={...p,airports:['FRA'],destination:'MIL'};
const searchResult=await search(solo,{fetcher:async(url,opt)=>{
 if(url.startsWith('https://whentofly.io/')){argsOf(url,opt);individualCalls.push('flight');return Response.json({results:[raw]})}
 assert.equal(url,'https://onebookingonline.com/mcp');
 const m=JSON.parse(opt.body);if(m.method==='notifications/initialized')return new Response(null,{status:202});
 if(m.method==='initialize'){individualCalls.push('hotel-init');return Response.json({jsonrpc:'2.0',id:m.id,result:{protocolVersion:'2025-03-26'}})}
 const a=m.params.arguments;individualCalls.push(m.params.name);
 const data=m.params.name==='search_hotels'?{country:'IT',destination:'Milan',check_in:a.check_in,check_out:a.check_out,occupancy,results:[{hotel_id:'foo',name:'Private Hotel',total_price:200,currency:'EUR',cheapest_offer_summary:{room:'Single room'}}]}:{...detail,hotel:{name:'Private Hotel',country_code:'IT',hotel_id:'foo'},offers:[{...room,booking_url:'https://onebookingonline.com/book/test',freshness:{source:'live',quoted_at:now}}]};
 return Response.json({jsonrpc:'2.0',id:m.id,result:{structuredContent:data}});
}});
assert.equal(searchResult.results.length,1);assert.deepEqual(individualCalls,['flight','hotel-init','search_hotels','get_hotel_offers']);
console.log('Individual mode: direct GET before hotel connection, real room contract and total confirmed');
