"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const read = file => fs.readFileSync(path.join(__dirname, file), "utf8");
const config = "london-winter-wonderland-2026-config.js";
const context = {window:{}};
vm.runInNewContext(read(config),context);
const {park,rides,worlds,fonts,rideConfig} = context.window.NAEHEN_LONDON_WINTER_WONDERLAND_2026;
assert.equal(park.slug,"london-winter-wonderland-2026");
assert.equal(park.kind,"fair");
assert.equal(park.startDate,"2026-11-19");
assert.equal(park.endDate,"2027-01-03");
assert.ok(park.closedDates.includes("2026-12-25"));
assert.equal(park.manualFairPricePerRide,true);
assert.equal(park.liveDataUrl,null);
assert.equal(park.liveWaits,false);
assert.equal(park.supportsPostedWait,false);
assert.match(park.officialMapUrl,/hydeparkwinterwonderland\.com\/map\//);
assert.ok(!park.specialMap);
assert.equal(new Set(rides.map(r=>r.id)).size,35);
assert.equal(rides.length,35);
assert.equal(rides.filter(r=>r.imageUrl && r.tariffs).length,19);
for (const ride of rides) {
  assert.match(ride.id,/^london-ww26-/);
  assert.equal(ride.priceEuro,null);
  assert.equal(rideConfig[ride.id].singleRider,false);
  assert.ok(park.fairZones.includes(ride.zone) && worlds[ride.id] && fonts[ride.id]);
  assert.match(ride.sourceUrl,/^https:\/\/hydeparkwinterwonderland\.com\//);
  for (const [label, advance, onDay] of ride.tariffs||[]) {
    assert.ok(label && Number.isFinite(advance) && Number.isFinite(onDay));
  }
}
const app=read("app.js"),index=read("index.html"),sw=read("sw.js");
const fun = app.slice(app.indexOf("  function publicFairPriceText("),app.indexOf("  function parkTracksRidePrices("));
const test={park,formatEuro:value=>value.toFixed(2)+" €"};
vm.runInNewContext(fun,test);
const munich=rides.find(r=>r.id==="london-ww26-munich-looping");
assert.equal(test.publicFairPriceText(munich,park),"ca. 14.36 €");
assert.equal(test.publicFairPriceText(rides.at(-1),park),"Vor Ort prüfen");
assert.equal(test.publicFairPriceText(munich,{}),"");
assert.equal(munich.tariffs[0][1],12);
assert.equal(munich.tariffs[0][2],12.5);
assert.ok(app.includes("window.NAEHEN_LONDON_WINTER_WONDERLAND_2026"));
assert.ok(index.indexOf(config)<index.indexOf("app.js?v="));
assert.ok(sw.includes(config));
assert.match(app,/function defaultFairPrice\(ride\) \{\s+if \(activeParkConfig\(\)\?\.manualFairPricePerRide === true\) return null;/);
console.log("PASS London: official season, 35 distinct events, GBP tariff/EUR estimate and no manual prefill.");
