const parks:Record<string,number>={"phantasialand":56,"europa-park":51,"movie-park-germany":310,"walibi-holland":53};
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:cors});
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response(null,{headers:cors});
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),token=req.headers.get("Authorization");
 if(!url||!anon||!key)return reply({error:"Server configuration missing"},503);
 if(!token?.startsWith("Bearer "))return reply({error:"Unauthorized"},401);
 try{
 const auth=await fetch(url+"/auth/v1/user",{headers:{apikey:anon,Authorization:token}});
 if(!auth.ok)return reply({error:"Unauthorized"},401);
 const body=await req.json();const park=body.park;
 if(typeof park!=="string"||!Object.hasOwn(parks,park))return reply({error:"Unknown park"},400);
 const headers={apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"};
 const rest=url+"/rest/v1/";
 const previous=await fetch(rest+"forecast_refresh?park=eq."+encodeURIComponent(park)+"&select=fetched_at",{headers});
 if(!previous.ok)throw Error("Cache query failed");
 const last=(await previous.json())[0]?.fetched_at;
 if(last&&Date.now()-Date.parse(last)<240000)return reply({cached:true,fetched_at:last});
 const upstream=await fetch("https://queue-times.com/parks/"+parks[park]+"/queue_times.json",{signal:AbortSignal.timeout(10000)});
 if(!upstream.ok)return reply({error:"Queue-Times unavailable"},503);
 const payload=await upstream.json(),now=Date.now();
 const source=[...(Array.isArray(payload.rides)?payload.rides:[]),...(Array.isArray(payload.lands)?payload.lands.flatMap((l:any)=>Array.isArray(l.rides)?l.rides:[]):[])];
 const rows=[...new Map(source.filter((r:any)=>Number.isInteger(r.id)&&typeof r.name==="string"&&typeof r.is_open==="boolean"&&Number.isFinite(Date.parse(r.last_updated))&&Date.parse(r.last_updated)<=now+60000&&Date.parse(r.last_updated)>=now-86400000).map((r:any)=>[r.id,{park,ride_id:r.id,ride_name:r.name,observed_at:new Date(r.last_updated).toISOString(),is_open:r.is_open,wait_minutes:r.is_open&&Number.isInteger(r.wait_time)&&r.wait_time>=0&&r.wait_time<=1000?r.wait_time:null}])).values()];
 if(!rows.length)return reply({error:"No usable observations"},503);
 const stored=await fetch(rest+"forecast_samples?on_conflict=park,ride_id,observed_at",{method:"POST",headers:{...headers,Prefer:"resolution=ignore-duplicates,return=minimal"},body:JSON.stringify(rows)});
 if(!stored.ok)throw Error("Sample write failed");
 const fetched_at=new Date().toISOString();
 const cache=await fetch(rest+"forecast_refresh?on_conflict=park",{method:"POST",headers:{...headers,Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({park,fetched_at})});
 if(!cache.ok)throw Error("Cache write failed");
 return reply({cached:false,fetched_at,count:rows.length});
 }catch(e){console.error(String(e));return reply({error:"Refresh unavailable"},503);}
});