import assert from 'node:assert/strict';
import {profile,normalizeFlights,joinRoom,search} from './split-engine.mjs';
const p=profile({airports:['DUS','FRA','AMS'],start:'2026-12-01',end:'2026-12-31',min:3,max:4,budget:350,adults:1,destination:'ANY'});
const raw={origin:'FRA',destination:'MIL',city:'Milan',price:72,currency:'EUR',price_scope:'per_adult',depart_date:'2026-12-05',return_date:'2026-12-08',outbound_departure_local:'2026-12-05T09:15:00+01:00',outbound_arrival_local:'2026-12-05T10:25:00+01:00',return_departure_local:'2026-12-08T07:00:00+01:00',return_arrival_local:'2026-12-08T08:20:00+01:00',nights_at_destination:3,relaxed:[],book_url:'https://example.com/flight'};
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
const stub=async(url,opt)=>{assert.equal(url,'https://whentofly.io/mcp','flight-only must never contact hotel provider');const m=JSON.parse(opt.body);requests.push(m);if(m.method==='notifications/initialized')return new Response(null,{status:202});let data;if(m.method==='initialize')data={protocolVersion:'2025-03-26'};else {assert.equal(m.params.name,'search_flights');assert.equal(m.params.arguments.adults,2);assert.equal(m.params.arguments.to,'airport:MXP,airport:LIN,airport:BGY');data={structuredContent:{results:[raw,raw,{...raw,price:200},{...raw,destination:'LON'}]}}}return Response.json({jsonrpc:'2.0',id:m.id,result:data})};
const flightResult=await search({...fp,destination:'MIL',airports:['DUS','FRA','AMS','CGN','HAM']},{fetcher:stub,onResult:r=>out.push(r)});
assert.equal(flightResult.hotelCalls,0);assert.equal(flightResult.hotelSearches,0);assert.equal(requests.filter(x=>x.method==='tools/call').length,2);assert.equal(out.length,1);assert.equal(out[0].kind,'flight_only');assert.equal(out[0].price,144);assert.equal(out[0].hotelPrice,undefined);assert.equal(flightResult.results.length,1);console.log('Flight-only mode: no hotel requests, batched airports, exact destination, total budget, deduplication and price labels passed');
if(process.argv.includes('--flights-live')){
 const start=new Date(Date.now()+86400000).toISOString().slice(0,10),end=new Date(Date.now()+30*86400000).toISOString().slice(0,10);
 const r=await search({...p,start,end,mode:'flights',airports:['DUS','AMS','FMO','CGN','DTM','HAJ','BRE','HAM','FRA']});
 assert.equal(r.hotelCalls,0);assert.ok(r.results.length,'No qualifying flight-only results');console.log('FLIGHT_ONLY_BENCHMARK '+JSON.stringify({firstMs:r.firstMs,totalMs:r.totalMs,results:r.results.length,hotelCalls:r.hotelCalls,batchesChecked:r.batchesChecked,errors:r.errors,cheapest:r.results[0].price,origin:r.results[0].origin,destination:r.results[0].destination}));
}

const cp=profile({...p,mode:'flights',destination:'CAI',airports:['FRA']});
const ca={...raw,destination:'CAI',city:'Cairo'},sp={...raw,destination:'SPX',city:'Giza',price:80,book_url:'https://example.com/spx'};
const normalized=normalizeFlights({results:[ca,sp,{...raw,destination:'HRG'}]},cp);assert.equal(normalized.length,2);assert.deepEqual(normalized.map(x=>[x.destination,x.destinationAirport,x.country]),[['CAI','CAI','EG'],['CAI','SPX','EG']]);
const mil=normalizeFlights({results:[{...raw,destination:'BGY'}]},profile({...p,destination:'MIL'}))[0];assert.equal(mil.destination,'MIL');assert.equal(mil.destinationAirport,'BGY');assert.equal(f.destinationAirport,null);
const calls=[];const cairo=await search(cp,{fetcher:async(url,opt)=>{assert.equal(url,'https://whentofly.io/mcp');const m=JSON.parse(opt.body);if(m.method==='notifications/initialized')return new Response(null,{status:202});let data={protocolVersion:'2025-03-26'};if(m.method==='tools/call'){calls.push(m.params.arguments.to);data={structuredContent:{results:[ca,sp]}}}return Response.json({jsonrpc:'2.0',id:m.id,result:data})}});
assert.deepEqual(calls,['airport:CAI,airport:SPX,airport:CCE']);assert.equal(cairo.results.length,2);assert.equal(cairo.hotelCalls,0);console.log('Metro search: all destination airports in one call; city grouping, airport identity and strict destination matching passed');
if(process.argv.includes('--metro-live')){
 const start=new Date(Date.now()+86400000).toISOString().slice(0,10),end=new Date(Date.now()+30*86400000).toISOString().slice(0,10);
 const r=await search({...cp,start,end,budget:350,airports:['DUS','AMS','FRA','HAM','BER','CGN','HAJ','BRE','FMO']});
 console.log('METRO_BENCHMARK '+JSON.stringify({firstMs:r.firstMs,totalMs:r.totalMs,results:r.results.length,airports:[...new Set(r.results.map(x=>x.destinationAirport))],batches:r.batchesChecked,errors:r.errors}));assert.equal(r.errors.length,0);assert.ok(r.results.every(x=>x.destination==='CAI'));assert.equal(r.hotelCalls,0);
}
