"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const app=fs.readFileSync(path.join(__dirname,"app.js"),"utf8");
const logic=app.slice(app.indexOf("  function resumableVisit("),app.indexOf("  async function enterApp("));
const park="movie-park-germany", fair="lemgo-klaeschen-2026";
const p={id:"visit",user_id:"me",park_slug:park,started_at:"2026-12-06T11:00:00Z",ended_at:null};
const f={...p,id:"fair",park_slug:fair,started_at:"2026-12-06T12:00:00Z"};
const factory=new Function("supa","store","PARKS","parkStoreKey","parkDayStartMs","setTimeout","clearTimeout",
  logic+"\nreturn {findResumeVisit,resumableVisit};");
function setup(result, cached={}, calls=[]){
 const builder={
   then(resolve,reject){return result==="timeout"?new Promise(()=>{}):Promise.resolve(result).then(resolve,reject);}
 };
 for(const method of ["select","eq","in","is","order","limit"]) builder[method]=(...args)=>{calls.push([method,...args]);return builder;};
 return factory(result===undefined?null:{from:(...args)=>{calls.push(["from",...args]);return builder;}},
   {get:(key,fallback)=>cached[key]??fallback},{[park]:{},[fair]:{},phantasialand:{}},
   (base,slug)=>base+":"+slug, day=>Date.parse(day.started_at),
   fn=>setTimeout(fn,2),clearTimeout);
}
const key=slug=>"naehen:parkDay:"+slug;
(async()=>{
 let calls=[];
 assert.deepEqual(await setup({data:[p]},{},calls).findResumeVisit("me",false),[park,p]);
 assert.deepEqual(calls.slice(0,4),[
   ["from","park_days"],["select","id,user_id,park_slug,started_at,ended_at,spielo_seconds,spielo_started_at"],
   ["eq","user_id","me"],["is","ended_at",null]
 ]);
 assert.deepEqual(await setup({data:[f]}, {[key(park)]:p}).findResumeVisit("me",false),[fair,f]);
 assert.equal(await setup({data:[]},{[key(park)]:p}).findResumeVisit("me",false),null,"Confirmed closed elsewhere: no stale redirect");
 assert.deepEqual(await setup("timeout",{[key(park)]:p,[key(fair)]:f}).findResumeVisit("me",false),[fair,f]);
 assert.equal(await setup({error:true},{[key(park)]:p}).findResumeVisit("someone-else",false),null);
 assert.equal(await setup({error:true},{[key(park)]:{...p,user_id:null}}).findResumeVisit("me",false),null);
 const local={...p,user_id:null};
 assert.deepEqual(await setup(undefined,{[key(park)]:local}).findResumeVisit("local",true),[park,local]);
 assert.equal(await setup(undefined,{[key(park)]:p}).findResumeVisit("local",true),null);
 assert.equal(await setup(undefined,{[key(park)]:{...local,ended_at:"2026-12-06T13:00:00Z"}}).findResumeVisit("local",true),null);
 const startup=app.slice(app.indexOf("  async function enterApp("),app.indexOf("  async function loadCloudParkArchive("));
 assert.match(startup,/openPersonalInbox[\s\S]+return;[\s\S]+await findResumeVisit/);
 assert.match(startup,/!activeParkSlug && !selectedVenueKind/);
 assert.match(startup,/await openPark\(resume\[0\], \{ resumeDay:resume\[1\] \}\)/);
 console.log("PASS startup visit: cloud, no open day, offline, scoped cache, fair, inbox and navigation.");
})().catch(err=>{console.error(err);process.exitCode=1;});
