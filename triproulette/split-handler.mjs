import {profile,search} from './split-engine.mjs';
// Bounded read-only route, no arbitrary upstream URL, no shared inventory cache.
// Shared upstream quota is authoritative; this in-memory gate is an extra conservative guard.
let active=false,lastStart=0,dayStarts=0,dayKey='';
const origins=new Set(['https://kaidistel.github.io','https://triproulette-two.vercel.app']);
const localOrigins=new Set(['http://127.0.0.1:8765','http://localhost:8765']);
export async function handleSplit(req,res,{local=false,run=search}={}){
 const origin=req.headers.origin,allowed=origins.has(origin)||(local&&(!origin||localOrigins.has(origin)));
 res.setHeader('Cache-Control','no-store');
 if(!allowed){res.statusCode=403;return res.end('Origin not permitted')}
 if(origin){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type');}
 if(req.method==='OPTIONS'){res.statusCode=204;return res.end()}
 if(req.method!=='POST'){res.statusCode=405;return res.end()}
 const json=(status,v)=>{res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(v))};
 let p;try{
  let b=req.body;
  if(b===undefined){let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>4096)throw Error('Oversized request')}b=raw}
  if(typeof b==='string')b=JSON.parse(b);
  if(!b||JSON.stringify(b).length>4096)throw Error('Invalid request');
  p=profile(b);const today=new Date().toISOString().slice(0,10);
  if(p.start<today||Date.parse(p.end)-Date.parse(today)>365*86400000)throw Error('Invalid travel dates');
 }catch{return json(400,{error:'Ungültiges Suchprofil. Nur Flüge: 1–2 Personen; Individualreisen: eine Person. Maximal 31 Tage.'})}
 const now=Date.now(),date=new Date(now).toISOString().slice(0,10);if(date!==dayKey){dayKey=date;dayStarts=0}
 if(active||now-lastStart<60000||dayStarts>=16){res.setHeader('Retry-After',String(dayStarts>=16?86400:Math.max(1,Math.ceil((lastStart+60000-now)/1000))));return json(429,{error:'Kostenloses Suchlimit erreicht. Bitte später erneut versuchen.'})}
 active=true;lastStart=now;dayStarts++;
 const controller=new AbortController();res.once('close',()=>controller.abort());
 res.statusCode=200;res.setHeader('Content-Type','application/x-ndjson; charset=utf-8');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Accel-Buffering','no');res.flushHeaders?.();
 const send=(type,data)=>{if(!res.destroyed&&!res.writableEnded)res.write(JSON.stringify({type,data})+'\n')};
 send('progress',{phase:'start'});
 try{
  const result=await run(p,{signal:controller.signal,onProgress:x=>send('progress',x),onResult:x=>send('result',x)});
  const {results,...summary}=result;send('done',{...summary,count:results.length,errors:summary.errors?.length||0});
 }catch(e){if(!controller.signal.aborted)send('error',{message:/429|RATE_LIMITED/i.test(String(e.message))?'Anbieterlimit erreicht. Bitte später erneut versuchen.':'Reisequelle vorübergehend nicht erreichbar.'})}
 finally{active=false;if(!res.destroyed&&!res.writableEnded)res.end()}
}
