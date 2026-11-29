import assert from 'node:assert/strict';
import http from 'node:http';
import {handleSplit} from './split-handler.mjs';
let calls=0;
const server=http.createServer((req,res)=>handleSplit(req,res,{local:true,run:async(p,{onProgress,onResult})=>{calls++;assert.equal(p.adults,1);onProgress({phase:'hotel',city:'Test'});onResult({kind:'separate_bookings',price:100});return {results:[{price:100}],flightCandidates:5,hotelSearches:1,errors:[]}}}));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{
 const url='http://127.0.0.1:'+server.address().port+'/api/split',start=new Date(Date.now()+86400000).toISOString().slice(0,10),end=new Date(Date.now()+5*86400000).toISOString().slice(0,10);
 const p={start,end,adults:1,budget:350,airports:['DUS'],destination:'ANY',min:3,max:4};
 const post=(body,origin='https://kaidistel.github.io')=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify(body)});
 assert.equal((await post(p,'https://example.com')).status,403);
 assert.equal((await post({...p,adults:2})).status,400);
 const pre=await fetch(url,{method:'OPTIONS',headers:{Origin:'https://kaidistel.github.io'}});assert.equal(pre.status,204);assert.equal(pre.headers.get('access-control-allow-origin'),'https://kaidistel.github.io');
 const r=await post(p);assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');const lines=(await r.text()).trim().split('\n').map(JSON.parse);assert.deepEqual(lines.map(x=>x.type),['progress','progress','result','done']);assert.equal(lines.at(-1).data.count,1);assert.equal(calls,1);
 const repeat=await post(p);assert.equal(repeat.status,429);assert.ok(Number(repeat.headers.get('retry-after'))>0);assert.equal(calls,1);console.log('Split endpoint validation, CORS, streaming, no-store and rate-limit checks passed');
}finally{await new Promise(r=>server.close(r))}
