"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const app = fs.readFileSync(path.join(__dirname, "app.js"), "utf8");
const a = app.indexOf("  function canReopenParkDay(");
const b = app.indexOf("  async function startParkDay(", a);
assert.ok(a >= 0 && b > a);
const setup = new Function("day", "rides", "supa", `
let activeParkSlug = day.park_slug, parkDay = null, active = null, sessions = [], parkDayRevision = 0;
let changingParkDay = false, savingRideEdit = false, savingDirectRepeat = false, globalArchiveRequest = 0;
const entry = {day, sessions:rides};
let parkArchive = [entry], globalArchiveEntries = [entry], persisted, closed, view;
const button = {};
const $ = () => button;
const messages = [];
const toast = (x) => messages.push(x);
const parkDayEndMs = (d) => Date.parse(d?.ended_at || d?.endedAt);
const history = {state: {naehenArchiveDetail:true, archiveDayId:day.id}, replaceState(s){this.state=s;}};
const location = {href:"https://example.test/naehen/"};
const currentUserId = () => supa ? "owner" : null;
const visitDayWord = (slug) => slug === "test-fair" ? "Kirmestag" : "Parktag";
const persistLocalState = () => { persisted = { parkDay, sessions, parkArchive }; };
const closeSheet = (id) => { closed = id; };
const switchView = (id) => { view = id; };
const renderAll = () => {};
${app.slice(a,b)}
return {entry, button, canReopenParkDay, bindReopenDayButton, reopenParkDay,
  setDay: d => parkDay = d, state: () => ({parkDay,sessions,parkArchive,globalArchiveEntries,persisted,closed,view,messages,history})};
`);
const now = Date.now();
const day = {id:"visit-id", park_slug:"test-park", started_at:new Date(now - 3600000).toISOString(),
  ended_at:new Date(now - 1000).toISOString()};
const rides = [{id:"ride-id", parkDayId:day.id, duration:300000, status:"ridden"}];
function mockCloud({conflict = false, fail = false} = {}) {
  const calls = [];
  return {calls, from(table) {
    calls.push(table);
    const query = {
      select(){return this;},
      update(doc){calls.push(doc);return this;},
      eq(...pair){calls.push(pair);return this;},
      is(...pair){calls.push(pair);return this;},
      limit(){return {data:conflict ? [{id:"other"}] : []};},
      single(){return fail ? {error:new Error("blocked"),data:null} : {data:{...day,user_id:"owner",ended_at:null}};}
    };
    return query;
  }};
}
(async () => {
  const local = setup(day, rides, null);
  local.bindReopenDayButton("#reopenArchiveDay", local.entry, "archiveDetailSheet");
  assert.equal(local.button.hidden,false);
  assert.match(local.button.textContent,/Parktag wieder öffnen/);
  local.button.onclick();
  await Promise.resolve();
  const result = local.state();
  assert.equal(result.parkDay.ended_at, null);
  assert.equal(result.parkDay.id, day.id);
  assert.equal(result.parkDay.started_at, day.started_at);
  assert.deepEqual(result.sessions,rides);
  assert.notEqual(result.sessions,rides);
  assert.deepEqual(result.parkArchive,[]);
  assert.deepEqual(result.globalArchiveEntries,[]);
  assert.equal(result.persisted.parkDay.id,day.id);
  assert.equal(result.closed,"archiveDetailSheet");
  assert.equal(result.view,"logView");
  assert.equal(result.history.state.naehenArchiveDetail,undefined);
  assert.equal(local.canReopenParkDay(local.entry),false);
  assert.equal(setup(day,rides,null).canReopenParkDay({day:{...day,ended_at:new Date(now-86400000).toISOString()}}),false);
  const fair = setup({...day,park_slug:"test-fair"},rides,null);
  fair.bindReopenDayButton("#reopenRecapDay",fair.entry,"recapSheet");
  assert.match(fair.button.textContent,/Kirmestag/);
  const cloud = mockCloud();
  const signedIn = setup({...day,user_id:"owner"},rides,cloud);
  await signedIn.reopenParkDay(signedIn.entry,"recapSheet");
  assert.equal(signedIn.state().parkDay.id,day.id);
  assert.deepEqual(cloud.calls.filter(Array.isArray),[
    ["user_id","owner"],["park_slug","test-park"],["ended_at",null],
    ["id","visit-id"],["user_id","owner"],["park_slug","test-park"],["ended_at",day.ended_at]
  ]);
  const conflict = mockCloud({conflict:true});
  const busy = setup(day,rides,conflict);
  await busy.reopenParkDay(busy.entry,"recapSheet");
  assert.equal(busy.state().parkDay,null);
  assert.equal(busy.state().parkArchive.length,1);
  assert.equal(conflict.calls.some(c=>c?.ended_at === null),false);
  const failed = setup(day,rides,mockCloud({fail:true}));
  await failed.reopenParkDay(failed.entry,"recapSheet");
  assert.equal(failed.state().parkDay,null);
  assert.equal(failed.state().parkArchive.length,1);
  assert.match(failed.state().messages.at(-1),/konnte nicht/);
  console.log("PASS: reopening preserves the visit and rides, and blocks conflicts and unconfirmed writes");
})().catch(error => { console.error(error); process.exitCode = 1; });
