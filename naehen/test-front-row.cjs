"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const app = fs.readFileSync(path.join(__dirname, "app.js"), "utf8");
const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
const extract = (start, end) => app.slice(app.indexOf("  function " + start + "("), app.indexOf(end, app.indexOf("  function " + start + "(")));
const types = extract("supportsFrontRowChoice", "  function renderLog(");
const persistence = extract("dbSessionToClient", "  async function saveFinishedToCloud(");
const { supportsFrontRowChoice, sessionQueueModeLabel, dbSessionToClient, cloudQueuePayload, mergeSessionSnapshots } =
  new Function("canonicalRideName", "isGameSession", types + persistence +
    "\nreturn {supportsFrontRowChoice,sessionQueueModeLabel,dbSessionToClient,cloudQueuePayload,mergeSessionSnapshots};")(
    (_id, _park, name) => name, () => false
  );
for (const rideId of ["taron", "raik", "fly"]) {
  assert.ok(supportsFrontRowChoice({parkSlug:"phantasialand", rideId}));
  assert.ok(!supportsFrontRowChoice({parkSlug:"other", rideId}));
}
assert.ok(!supportsFrontRowChoice({parkSlug:"phantasialand", rideId:"chiapas"}));
const normal = {id:"test", rideId:"taron", rideName:"Taron", type:"regular", status:"ridden",
  startedAt:1, endedAt:150001, duration:150000, posted:20, parkDayId:"day", parkSlug:"phantasialand"};
const front = {...normal, queueVariant:"front_row"};
const payload = cloudQueuePayload(front, "user");
assert.deepEqual(payload.ticket_metadata, {queueVariant:"front_row"});
assert.equal(payload.queue_type, "regular", "Existing DB queue type constraint remains valid");
assert.equal(payload.wait_seconds, 150);
assert.equal(sessionQueueModeLabel(dbSessionToClient(payload, "phantasialand")), "1. Reihe");
assert.equal(sessionQueueModeLabel(dbSessionToClient(cloudQueuePayload(normal, "user"), "phantasialand")), "Normal");
assert.equal(sessionQueueModeLabel({...normal, type:"single"}), "👤 Single Rider");
assert.equal(mergeSessionSnapshots([front], [normal])[0].queueVariant, "front_row");
assert.match(app, /postedComparable = ridden\.filter\(\(session\) =>\s*session\.queueVariant !== "front_row"/);
assert.doesNotMatch(html, />[^<]*BOARDING/);
assert.match(html, /id="boardBtn">🧵 GENÄHT/);
assert.match(html, /class="hidden" id="finishQueueChoice"/);
console.log("PASS front-row eligibility, metadata round trip, legacy/SR compatibility and finish label.");
