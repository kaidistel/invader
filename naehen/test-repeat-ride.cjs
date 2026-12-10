"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const app = fs.readFileSync(path.join(__dirname, "app.js"), "utf8");
const extract = (start, end) => {
  const a = app.indexOf(start), b = app.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, start);
  return app.slice(a, b);
};
const testBody = extract("  let savingDirectRepeat = false;", "  async function announcementApi(");
const render = app.match(/  function renderLog\(\) \{[\s\S]*?\n  \}/)?.[0];
assert.ok(render, "current log renderer");
const bind = app.match(/    \$\("#log"\)\?\.addEventListener\("click", event => \{\n      const button = event.target.closest\("\[data-direct-repeat-id\]"\);[\s\S]*?\n    \}\);/)?.[0];
assert.ok(bind, "delegated repeat click handler");
function fixture({cloud = false, autoFail = false} = {}) {
  const clock = {now: 10_000_000};
  const source = {id:"original", rideId:"chiapas", rideName:"Chiapas", parkSlug:"phantasialand",
    type:"single", posted:30, priceEuro:null, admissionType:"virtual_line", reservationNote:"do not copy",
    startedAt:1_000_000, endedAt:1_720_000, duration:720000, status:"ridden", parkDayId:"day", synced:true};
  const stored = [], saves = [], toasts = [];
  let release, reject;
  const deferred = new Promise((resolve, fail) => { release = resolve; reject = fail; });
  const log = {innerHTML:"", addEventListener(_type, fn){this.click=fn;}};
  const api = new vm.Script(`
    let parkDay={id:"day"}, activeParkSlug="phantasialand", active=null, finishingQueue=false, savingRideEdit=false, changingParkDay=false,
      sessions=[source], totalRideCount=1, userId=${cloud ? '"user"' : "null"}, localMode=${!cloud}, supa=${cloud};
    const $=selector=>selector==="#log"?log:null, currentUserId=()=>userId;
    const venueIsFair=slug=>(slug??activeParkSlug)==="fair", isNonRideSession=s=>s.rideId.startsWith("wintershow-");
    const isFoodSession=()=>false, isGameSession=()=>false, isShowSession=isNonRideSession;
    const hasFinishedSession=s=>["ridden","aborted"].includes(s.status)&&Number.isFinite(s.endedAt)&&s.endedAt>0;
    const escapeHtml=String, operatorForSession=()=>"", fairTicketNote=()=>"", protocolSeasonForDay=()=>"",
      protocolCardAttrs=()=>"", protocolPhoto=()=>"", protocolSessionRideId=()=>"", admissionNoteHtml=()=>"", paidRidePriceHtml=()=>"",
      sessionQueueModeLabel=()=>"", rideTimeLabel=()=>"", minutesRounded=ms=>Math.round(ms/60000), formatEuro=String;
    const editRideButtonHtml=()=>"", loggedRideTimeMs=s=>s.endedAt??s.startedAt;
    let id=0; const createId=()=>"repeat-"+(++id);
    const persistLocalState=()=>stored.push({slug:activeParkSlug,user:userId,rows:sessions.map(s=>({...s})),count:totalRideCount});
    const saveFinishedToCloud=(session,owner)=>{saves.push({session:{...session},owner});return deferred;};
    const toast=message=>toasts.push(message), renderAll=()=>renderLog();
    ${render}
    ${testBody}
    ${bind}
    ({renderLog, recordDirectRepeat, directRepeatSource, state:()=>({sessions,totalRideCount}),
      setDay:x=>{parkDay=x}, setActive:x=>{active=x}, setSlug:x=>{activeParkSlug=x},
      setUser:x=>{userId=x}, setSessions:x=>{sessions=x}});
  `).runInNewContext({
    source, log, stored, saves, deferred, toasts, console:{warn(){}},
    Date: class extends Date { static now(){return clock.now;} }
  });
  if (autoFail) setImmediate(() => reject(new Error("offline")));
  return {api, clock, source, log, stored, saves, toasts, release};
}
(async()=>{
  const {api, clock, source, log, stored} = fixture();
  api.renderLog();
  assert.match(log.innerHTML, /data-direct-repeat-id="original"/);
  log.click({target:{closest:()=>({dataset:{directRepeatId:"original"}})}});
  let state = api.state();
  assert.equal(state.totalRideCount, 2);
  assert.equal(state.sessions.length, 2);
  assert.equal(state.sessions[1], source);
  const ride = state.sessions[0];
  assert.equal(ride.rideId,"chiapas");
  assert.equal(ride.parkDayId,"day");
  assert.equal(ride.wait_seconds,undefined);
  assert.equal(ride.duration,0);
  assert.equal(ride.startedAt,ride.endedAt);
  assert.equal(ride.posted,null);
  assert.equal(ride.type,"regular");
  assert.equal(ride.admissionType,undefined);
  assert.equal(ride.priceEuro,null);
  assert.equal(stored.at(-1).rows.length,2);
  assert.match(log.innerHTML, /0 min/);
  await api.recordDirectRepeat(ride.id);
  assert.equal(api.state().totalRideCount,2,"A quick second click on the new button must not add another ride");
  clock.now+=1001;
  await api.recordDirectRepeat("original");
  assert.equal(api.state().totalRideCount,2,"The previous source must no longer accept a repeat");
  await api.recordDirectRepeat(ride.id);
  assert.equal(api.state().totalRideCount,3,"A later intentional repeat remains available");

  api.setActive({id:"queue"});
  assert.equal(api.directRepeatSource(),null);
  api.setActive(null);
  api.setSessions([{...source,id:"show",rideId:"wintershow-test",endedAt:clock.now+1000},source]);
  assert.equal(api.directRepeatSource(),null,"Do not copy a show or offer an older ride after one");
  api.setSessions([{...source,id:"aborted",status:"aborted",endedAt:clock.now+1000},source]);
  assert.equal(api.directRepeatSource(),null,"Do not offer a repeat after a later aborted queue");
  api.setSlug("fair");
  assert.equal(api.directRepeatSource(),null,"Fair admissions are paid and don't get a park repeat");
  api.setSlug("phantasialand");
  api.setSessions([source]);
  api.setDay({id:"day",user_id:"another-user"});
  assert.equal(api.directRepeatSource(),null,"Do not record on a cached day of a different account");
  api.setDay(null);
  assert.equal(api.directRepeatSource(),null);

  const signedIn = fixture({cloud:true});
  const pending = signedIn.api.recordDirectRepeat("original");
  assert.equal(signedIn.saves.length,1);
  assert.equal(signedIn.saves[0].owner,"user");
  assert.equal(signedIn.saves[0].session.duration,0);
  await signedIn.api.recordDirectRepeat("original");
  assert.equal(signedIn.saves.length,1,"Do not submit twice during cloud sync");
  const writes = signedIn.stored.length;
  signedIn.api.setUser("other-user");
  signedIn.api.setSlug("walibi-holland");
  signedIn.api.setDay({id:"other-visit"});
  signedIn.api.setSessions([]);
  signedIn.release();
  await pending;
  assert.equal(signedIn.stored.length,writes,"Do not persist into a different park/account when cloud returns");
  assert.equal(signedIn.toasts.length,0);

  const offline = fixture({cloud:true, autoFail:true});
  await offline.api.recordDirectRepeat("original");
  assert.equal(offline.api.state().sessions[0].synced,false);
  assert.equal(offline.stored.at(-1).rows.length,2);
  assert.match(offline.toasts.at(-1),/Lokal gespeichert/);
  console.log("PASS direct repeat: log entry point, zero wait, offline storage, no accidental duplicates and safe cloud context");
})().catch(error=>{console.error(error);process.exitCode=1;});
