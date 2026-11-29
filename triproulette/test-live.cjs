const assert=require('node:assert/strict');
const Q=require('./quality.js');
const {performance}=require('node:perf_hooks');
const endpoint='https://triproulette-two.vercel.app/api/mcp';
const headers={'Content-Type':'application/json','Accept':'application/json','Origin':'https://kaidistel.github.io'};
let id=0,requestCount=0;
const started=performance.now(),ms=t=>Math.round(performance.now()-t),date=n=>new Date(Date.now()+n*86400000).toISOString().slice(0,10);
async function rpc(method,params,notify=false){
 const t=performance.now();requestCount++;
 const res=await fetch(endpoint,{method:'POST',headers,body:JSON.stringify({jsonrpc:'2.0',...(!notify?{id:++id}:{}),method,params}),signal:AbortSignal.timeout(35000)});
 assert.equal(res.headers.get('access-control-allow-origin'),'https://kaidistel.github.io','CORS');
 assert.ok(res.ok,method+' HTTP '+res.status);const sid=res.headers.get('mcp-session-id');if(sid)headers['Mcp-Session-Id']=sid;
 if(notify){await res.text();return null}
 const msg=await res.json();assert.ok(!msg.error,method+' RPC error');assert.ok(msg.result,method+' missing result');console.log(method,params?.name||'',ms(t)+' ms');return msg.result;
}
function unpack(r){assert.ok(!r.isError,'Provider returned error');const v=r.structuredContent||JSON.parse(r.content.find(c=>c.type==='text').text);assert.equal(v.success,true,'Provider success flag');return v}
(async()=>{
 const init=await rpc('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'NaehenQA',version:'1.0'}});
 assert.ok(init.protocolVersion);headers['MCP-Protocol-Version']=init.protocolVersion;await rpc('notifications/initialized',{},true);
 const list=await rpc('tools/list',{});const search=list.tools.find(t=>t.name==='search_flight_and_hotel_package'),rooms=list.tools.find(t=>t.name==='select_hotel_options');assert.ok(search&&rooms,'Required tools');
 const makeArgs=(tool,args)=>Object.fromEntries(Object.entries(args).filter(([k])=>Object.hasOwn(tool.inputSchema.properties,k)).map(([k,v])=>[k,tool.inputSchema.properties[k].type==='string'?String(v):v]));
 let first=null,count=0,routeErrors=0;const metrics=[];
 for(const [origin,destination] of [['DUS','MLA'],['CGN','BUD'],['AMS','LON']]){
  const t=performance.now(),start=date(21),end=date(24);let verified=0;
  try{
   const pkg=unpack(await rpc('tools/call',{name:search.name,arguments:makeArgs(search,{origin,destination,date_from:start,date_to:end,adults:1,ch_ages:'',lang:'de',sort:'price',max_results:2,accommodation_type:'1,2,3,5,6,7,8,9,12,13,14'})}));
   assert.ok(Array.isArray(pkg.products_summary),'Package response shape');
   for(const h of pkg.products_summary.slice(0,2)){
    try{
     const detail=unpack(await rpc('tools/call',{name:rooms.name,arguments:makeArgs(rooms,{search_id:pkg.search_id,hotel_internal_id:h.internal_id_hotel,date_from:start,date_to:end})}));
     for(const room of Q.privateRooms(detail)){assert.ok(Q.isPrivate(room));assert.ok(Number(room.price)>0);verified++;count++;if(first===null)first=ms(started)}
    }catch(e){routeErrors++;console.error('Room check failed:',e.message)}
   }
   metrics.push({origin,destination,verified,elapsed_ms:ms(t)});
  }catch(e){routeErrors++;console.error('Route failed:',origin,destination,e.message);metrics.push({origin,destination,error:e.message,elapsed_ms:ms(t)})}
 }
 const result={first_verified_ms:first,total_ms:ms(started),requests:requestCount,verified_room_options:count,errors:routeErrors,routes:metrics,target_5s_met:first!==null&&first<=5000};
 console.log('LIVE_BENCHMARK '+JSON.stringify(result));assert.equal(routeErrors,0,'Live errors');assert.ok(count>0,'No verified private rooms');
})().catch(e=>{console.error(e.message);process.exitCode=1});
