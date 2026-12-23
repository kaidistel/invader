const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const sandbox={window:{}};
vm.runInNewContext(fs.readFileSync(__dirname+"/hamburg-fruehlingsdom-2027-config.js","utf8"),sandbox);
const m=sandbox.window.NAEHEN_HAMBURG_FRUEHLINGSDOM_2027;
assert.equal(m.park.slug,"hamburg-fruehlingsdom-2027");
assert.equal(m.park.startDate,"2027-03-19");assert.equal(m.park.endDate,"2027-04-18");
assert.equal(m.park.kind,"fair");assert.equal(m.park.specialMap,undefined);assert.equal(m.park.liveWaits,false);
assert.equal(m.rides.length,50);assert.equal(new Set(m.rides.map(r=>r.id)).size,50);
assert.deepEqual(Array.from(m.rides.filter(r=>r.new2027),r=>r.id),["fruehlingsdom27-maverick","fruehlingsdom27-nordman-viking-coaster-2","fruehlingsdom27-inception","fruehlingsdom27-funky"]);
for(const r of m.rides){assert.ok(r.operator);assert.equal(r.priceEuro,null);assert.ok(r.id.startsWith("fruehlingsdom27-"));assert.ok(m.worlds[r.id]&&m.fonts[r.id]&&m.rideConfig[r.id]);if(r.imageUrl){assert.ok(r.imageCredit&&r.imageSourceUrl)}}
assert.ok(m.rides[1].imageUrl.includes("WILDEMAUSXXL"));
assert.equal(m.rides.at(-1).name,"Mini Express");
for(const file of ["index.html","sw.js"]) assert.ok(fs.readFileSync(__dirname+"/"+file,"utf8").includes("hamburg-fruehlingsdom-2027-config.js"));
console.log("PASS Frühlingsdom 2027: 50 unique rides, all operators, four premieres, manual prices, no map, PWA registration.");
