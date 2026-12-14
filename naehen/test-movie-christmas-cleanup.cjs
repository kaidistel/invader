"use strict";
/* Movie Park Christmas UX: snow reuses Wintertraum engine; Horrorwood only
 * disappears from the current queue list, not historical visit records. */
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const read=name=>fs.readFileSync(path.join(__dirname,name),"utf8");
const app=read("app.js"),html=read("index.html");
const snow=read("wintertraum-snow.js"),snowCss=read("wintertraum-snow.css");
const movieCss=read("movie-christmas.css"),sw=read("sw.js");
const start=app.indexOf("  // Halloween Horror Festival content must never leak");
const end=app.indexOf("  // Christmas-specific attraction artwork",start);
assert.ok(start>0&&end>start,"Cannot isolate seasonal horror-maze exclusion");
const isMaze=new Function(app.slice(start,end)+"\nreturn movieChristmasHorrorMaze;")();
const mazes=[
 "Jason Universe","PHOBIA","Blood Moon Trailer Park","Ahoj Brause Horror Lab",
 "A Quiet Place","Hell House","Final Stop","Murder Museum",
 "Secrets of St. Elmo","The Slaughterhouse","Circus of Freaks","Unhallowed 2"
];
for(const maze of mazes){
 assert.ok(isMaze(maze,""),"Forgotten seasonal Halloween maze: "+maze);
 assert.ok(isMaze("",maze.toLowerCase().replaceAll(" ","-")),"Maze identifier not covered: "+maze);
}
for(const ride of ["Van Helsing's Factory","Ghost Chasers","The High Fall","Excalibur",
 "Movie Park Studio Tour","Journey to the Forbidden Chamber"]){
 assert.equal(isMaze(ride,""),false,"Do not accidentally remove permanent ride: "+ride);
}
assert.ok(app.includes('parkSlug === "movie-park-germany" && MOVIE_CHRISTMAS_ACTIVE &&') &&
 app.includes("movieChristmasHorrorMaze(normalizedName, normalizedId)") &&
 app.includes("if (isExcludedRide(raw.name, id, park.slug)) return null;") &&
 app.includes("!isExcludedRide(ride.name, ride.id, activeParkSlug)"),
 "Halloween mazes must be filtered in the Christmas live feed and displayed rides");
assert.ok(!/parkArchive\.filter\([^)]*movieChristmasHorrorMaze/.test(app),
 "Historical Halloween visit archives must remain untouched");

// The large Christmas promo must not occupy the ride list by default.
assert.match(html,/<details class="movieChristmasSection" id="movieChristmasSection"[^>]+hidden>/);
assert.match(html,/<summary class="mpcSummary">/);
assert.equal((html.match(/class="mpcFeature mpcFeature--/g)||[]).length,4,
 "Official Christmas show links must still be accessible on expand");
assert.ok(!html.includes('class="mpcSectionIntro"')&&!html.includes('class="mpcIntroMeta"') &&
 !html.includes('class="mpcFootnote"')&&!html.includes('class="mpcDisclaimer"'),
 "Long redundant info blocks must be removed");
assert.ok(movieCss.includes(".movieChristmasSection:not([open]) .mpcProgram{display:none!important}") &&
 movieCss.includes(".mpcSummary")&&movieCss.includes(".mpcQuickLinks"),
 "Program drawer should be compact and closed until requested");

const storage=new Map();
const body={dataset:{park:"movie-park-germany",season:"hollywood-christmas"},
  classList:{contains:()=>false}};
const canvas={hidden:true,dataset:{},width:0,height:0,
  getContext:()=>({clearRect(){},setTransform(){}})};
const appEl={classList:{contains:()=>false}};
const handlers={};
const button={hidden:true,disabled:false,title:"",dataset:{},
  setAttribute(name,val){this[name]=val},
  addEventListener(name,fn){handlers[name]=fn}};
const motion={matches:false,addEventListener(name,fn){handlers.motion=fn}};
const fakeDocument={
  body,hidden:false,
  getElementById(id){return {
    winterSnowCanvas:canvas,winterSnowToggle:button,app:appEl
  }[id]||null},
  querySelector(){return null},querySelectorAll(){return []},
  addEventListener(){},
};
const fakeWindow={
  innerWidth:390,innerHeight:800,devicePixelRatio:1,
  matchMedia(){return motion},
  addEventListener(){},
  requestAnimationFrame(){return 1},
  cancelAnimationFrame(){},
};
const localStorage={
  getItem(key){return storage.has(key)?storage.get(key):null},
  setItem(key,val){storage.set(key,val)}
};
const ctx={window:fakeWindow,document:fakeDocument,localStorage,
  MutationObserver:class{observe(){}},Math};
vm.runInNewContext(snow,ctx,{filename:"wintertraum-snow.js"});
const engine=fakeWindow.NAEHEN_WINTER_SNOW;
assert.ok(engine,"Shared snow engine must be available");
assert.equal(engine.getState().enabled,true,"Movie Park Christmas snow starts on");
assert.equal(engine.getState().running,true,"Movie Park Christmas snow starts animating");
assert.equal(canvas.hidden,false,"Canvas visible in Movie Park");
assert.equal(button.hidden,false,"Snow toggle visible in Movie Park");
assert.ok(handlers.click,"Button must toggle snow");
handlers.click();
assert.equal(engine.getState().enabled,false,"User can disable Movie Park snow");
assert.equal(storage.get("naehen:movie-christmas:snowfall"),"off",
 "Movie Park snowfall preference must save separately");
body.dataset.park="phantasialand";body.dataset.season="wintertraum";
engine.refresh();
assert.equal(engine.getState().enabled,true,
 "Turning off Movie Park snow must not switch off Phantasialand snowfall");
assert.equal(button.hidden,false);
body.dataset.park="movie-park-germany";body.dataset.season="hollywood-christmas";
engine.refresh();
assert.equal(engine.getState().enabled,false,"Movie Park preference must be restored");
handlers.click();
assert.equal(engine.getState().running,true,"Reenabled snowfall should resume");
motion.matches=true;handlers.motion();
assert.equal(engine.getState().running,false,
 "Reduced-motion preference must stop the animation");
assert.equal(button.disabled,true,"Reduced-motion setting is reflected in control");
motion.matches=false;handlers.motion();
body.dataset.park="london-winter-wonderland-2026";body.dataset.season="london-winter";
engine.refresh();
assert.equal(engine.getState().running,true,"London uses the same canvas engine");
assert.equal(canvas.dataset.snowVenue,"london");
handlers.click();
assert.equal(storage.get("naehen:london-winter-wonderland:snowfall"),"off");
body.dataset.park="phantasialand";body.dataset.season="wintertraum";
engine.refresh();
assert.equal(engine.getState().running,true,"London toggle does not disable Phantasialand snowfall");
body.dataset.park="europa-park";body.dataset.season="hallowinter";
engine.refresh();
assert.equal(canvas.hidden,true,"Snow must not appear in Europa-Park");
assert.equal(button.hidden,true,"Snow toggle must not appear in Europa-Park");
assert.ok(snowCss.includes('body[data-park="movie-park-germany"][data-season="hollywood-christmas"] #winterSnowCanvas') &&
 snowCss.includes("prefers-reduced-motion:reduce") &&
 snowCss.includes('body[data-park="phantasialand"][data-season="wintertraum"]'),
 "Snow CSS must style both winter parks without leaking to other parks");
assert.ok(sw.includes("naehen-v" + html.match(/app\.js\?v=(\d+)/)?.[1]) &&
 html.includes('wintertraum-snow.js?v=208') &&
 html.includes('wintertraum-snow.css?v=208') &&
 html.includes('movie-christmas.css?v=200'),
 "New snow design must be delivered through versioned PWA assets");
console.log("PASS Movie Park Christmas cleanup: snowfall toggles, separate preferences, reduced motion, Halloween maze filter, compact show rail, versioned PWA");

// Both parks use the existing show-session storage without polluting rides.
const isolate=(from,to)=>{
 const a=app.indexOf(from), b=app.indexOf(to,a+1);
 assert.ok(a>=0 && b>a,from);
 return app.slice(a,b);
};
const showCtx={
 WINTERTRAUM_DATE:"2026-12-06",WINTERTRAUM_ACTIVE:true,
 WINTERTRAUM_SHOWS:{"tiempo-de-fuego":"Tiempo de Fuego"},
 activeParkSlug:"movie-park-germany",parkDay:null,sessions:[],savingWinterShow:false,
 changingParkDay:false,createId:(()=>{let id=0;return ()=>"id-"+ ++id;})(),
 $:()=>null,toast:()=>{},persistLocalState:()=>{},renderAll:()=>{},
 renderWinterShowStatus:()=>{},renderMovieChristmasShows:()=>{},renderIceStock:()=>{},
 currentUserId:()=>null,supa:null,console
};
vm.createContext(showCtx);
vm.runInContext(
 isolate("  function phantasialandLocalDate(", "  const WINTERTRAUM_DATE") +
 isolate("  const MOVIE_CHRISTMAS_SHOWS", "  const MOVIE_CHRISTMAS_HERO") +
 isolate("  const MOVIE_ICE_STOCK_ID", "  function wintertraumRideImage(") +
 isolate("  async function recordWinterShow(", "  function admissionNoteHtml("),
 showCtx);
(async()=>{
 assert.match(html,/id="movieChristmasLogging"/);
 assert.ok(sw.includes("'./movie-christmas.css?v=200'"));
 assert.equal(showCtx.movieChristmasShowsOn("2026-12-06").length,8);
 assert.equal(showCtx.movieChristmasShowsOn("2026-12-19").length,9);
 assert.equal(showCtx.movieChristmasShowsOn("2027-01-06").length,0);
 await showCtx.recordWinterShow("christmas-tree-celebration","movie-park-germany");
 assert.equal(showCtx.sessions.length,0,"Do not log without an active visit");
 showCtx.parkDay={id:"visit",park_slug:"movie-park-germany",started_at:"2026-12-06T07:00:00Z"};
 await showCtx.recordWinterShow("leslie-b-harmonies","movie-park-germany");
 await showCtx.recordWinterShow("tiempo-de-fuego");
 assert.equal(showCtx.sessions.length,0,"Do not allow off-day gospel or shows from another park");
 await showCtx.recordWinterShow("christmas-tree-celebration","movie-park-germany");
 await showCtx.recordWinterShow("christmas-tree-celebration","movie-park-germany");
 assert.equal(showCtx.sessions.length,2);
 assert.notEqual(showCtx.sessions[0].id,showCtx.sessions[1].id);
 const row=showCtx.sessions[0];
 assert.equal(row.rideId,"wintershow-movie-christmas-christmas-tree-celebration");
 assert.equal(row.parkDayId,"visit");
 assert.equal(row.type,"regular");
 assert.equal(row.duration,null);
 assert.equal(row.posted,null);
 assert.equal(row.status,"ridden");
 assert.equal(showCtx.winterShowCount(showCtx.sessions),2);
 assert.ok(showCtx.sessions.every(showCtx.isShowSession));
 showCtx.parkDay.started_at="2026-12-18T23:30:00Z"; // Already 19 December in Germany
 await showCtx.recordWinterShow("leslie-b-harmonies","movie-park-germany");
 assert.equal(showCtx.sessions[0].rideName,"Leslie B. Harmonies");
 showCtx.activeParkSlug="phantasialand";
 showCtx.parkDay={id:"phl-visit",park_slug:"phantasialand"};
 await showCtx.recordWinterShow("tiempo-de-fuego");
 assert.equal(showCtx.sessions[0].rideId,"wintershow-tiempo-de-fuego");
 console.log("PASS Movie Park Christmas shows: official line-up, Berlin-date special, safe logging, repeat and unchanged Wintertraum IDs");
})().catch(err=>{console.error(err);process.exitCode=1;});

const iceContext={
 WINTERTRAUM_DATE:"2026-12-06",activeParkSlug:"movie-park-germany",
 parkDay:null,sessions:[],savingWinterShow:false,changingParkDay:false,
 createId:(()=>{let id=0;return ()=>"ice-"+ ++id;})(),$:()=>null,toast:()=>{},persistLocalState:()=>{},renderAll:()=>{},
 renderMovieChristmasShows:()=>{},currentUserId:()=>null,supa:null,escapeHtml:String,console
};
vm.createContext(iceContext);
vm.runInContext(
 isolate("  function phantasialandLocalDate(", "  const WINTERTRAUM_DATE") +
 isolate("  const MOVIE_CHRISTMAS_SHOWS", "  const MOVIE_CHRISTMAS_HERO") +
 isolate("  const MOVIE_ICE_STOCK_ID", "  function wintertraumRideImage(") +
 isolate("  function hasFinishedSession(", "  async function saveFinishedToCloud(") +
 isolate("  function iceStockAvailable(", "  function renderMovieChristmasShows("),iceContext);
(async()=>{
 assert.match(html,/id="movieIceStockRounds"/);
 await iceContext.saveIceStock();
 assert.equal(iceContext.sessions.length,0);
 iceContext.parkDay={id:"winter",park_slug:"movie-park-germany",started_at:"2026-12-06T11:00:00Z"};
 await iceContext.saveIceStock("Ben");
 assert.equal(iceContext.sessions.length,0);
 await iceContext.saveIceStock();
 const old=iceContext.sessions[0];
 assert.equal(old.rideName,"Eisstockschießen");
 assert.equal(old.duration,null);
 assert.equal(iceContext.isNonRideSession(old),true);
 await iceContext.saveIceStock("Ben",old.id);
 await iceContext.saveIceStock();
 const second=iceContext.sessions[0];
 await iceContext.saveIceStock("Kai",second.id);
 await iceContext.saveIceStock();
 const third=iceContext.sessions[0];
 await iceContext.saveIceStock("Kai","not-a-round");
 await iceContext.saveIceStock("Jemand",third.id);
 assert.deepEqual(Array.from(iceContext.currentIceStockRounds(),iceContext.iceStockWinner),["Ben","Kai",""]);
 await iceContext.saveIceStock("Kai",old.id);
 const edited=iceContext.currentIceStockRounds()[0];
 assert.equal(iceContext.sessions.length,3);
 assert.equal(edited.id,old.id);
 assert.equal(edited.startedAt,old.startedAt);
 assert.deepEqual(Array.from(iceContext.currentIceStockRounds(),iceContext.iceStockWinner),["Kai","Kai",""]);
 assert.match(iceContext.iceStockRecap(iceContext.sessions),/Runde 3: gespielt, ohne Gewinner/);
 assert.equal(iceContext.winterShowCount(iceContext.sessions),0);
 const payload=iceContext.cloudQueuePayload(edited,"owner");
 assert.equal(payload.ride_name,"Eisstockschießen · Gewinner: Kai");
 assert.equal(payload.wait_seconds,null);
 assert.equal(iceContext.mergeSessionSnapshots([edited],[old])[0].rideName,payload.ride_name);
 assert.equal(iceContext.mergeSessionSnapshots([{...edited,synced:true}],[old])[0].rideName,old.rideName);
 iceContext.parkDay={id:"next",park_slug:"movie-park-germany",started_at:"2026-12-07T11:00:00Z"};
 assert.equal(iceContext.currentIceStockRounds().length,0);
 await iceContext.saveIceStock("Ben",old.id);
 assert.equal(iceContext.sessions.length,3);
 iceContext.activeParkSlug="phantasialand";
 await iceContext.saveIceStock();
 assert.equal(iceContext.sessions.length,3);
 console.log("PASS Movie Park Eisstockschießen: multiple rounds per visit, independent winners, archive, separate metrics");
})().catch(err=>{console.error(err);process.exitCode=1;});
