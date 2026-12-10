"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const http = require("node:http");
const path = require("node:path");
const { chromium } = require("playwright");

(async () => {
  const mime = {js:"text/javascript",html:"text/html",css:"text/css",json:"application/json",webmanifest:"application/manifest+json",svg:"image/svg+xml"};
  const server = http.createServer(async (req, res) => {
    try {
      const file = path.resolve(__dirname, "." + new URL(req.url, "http://localhost").pathname.replace(/^\/$/, "/index.html"));
      if (!file.startsWith(__dirname + path.sep)) return res.writeHead(403).end();
      res.writeHead(200, {"content-type":mime[file.split(".").at(-1)] || "application/octet-stream"}).end(await fs.readFile(file));
    } catch { if (!res.headersSent) res.writeHead(404); res.end(); }
  }).listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  const origin = "http://127.0.0.1:" + server.address().port;
  let browser;
  try {
    browser = await chromium.launch({executablePath:process.env.CHROMIUM || undefined,args:["--no-sandbox"]});
    for (const width of [320,390]) {
      const page = await browser.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:"block"});
      const errors = [];
      page.setDefaultTimeout(7500);
      page.on("pageerror", e => errors.push(e.message));
      await page.route("**/*", route => route.request().url().startsWith(origin) ? route.continue() : route.abort());
      await page.goto(origin + "/?dev=1");
      await page.locator("#localModeBtn").click();
      await page.locator('[data-select-venue-kind="park"]').click();
      await page.locator('[data-park="phantasialand"]').click();
      await page.locator("#parkDayBtn").click();
      const choice = page.locator("#finishQueueChoice");
      const entries = () => page.evaluate(() => JSON.parse(localStorage.getItem("naehen:sessions:phantasialand")));
      const start = async (id) => {
        await page.locator('#rides [data-queue="' + id + '"]').click();
        assert.doesNotMatch(await page.locator("#queueSheet").innerText(), /1\. Reihe/);
        await page.locator("#startQueue").click();
        assert.match(await page.locator("#boardBtn").innerText(), /GENÄHT/);
        assert.equal(await choice.isVisible(), false);
      };
      for (const ride of ["taron","raik","fly"]) {
        await start(ride);
        await page.locator("#boardBtn").click();
        assert.equal((await entries()).find(item => item.rideId === ride).status, "waiting");
        assert.ok(await choice.isVisible());
        const rect = await choice.boundingBox();
        assert.ok(rect.x >= 0 && rect.x + rect.width <= width + 1);
        if (ride === "taron") {
          await page.locator("#cancelFinishChoice").click();
          assert.equal(await choice.isVisible(), false);
          assert.equal((await entries()).find(item => item.rideId === ride).status, "waiting");
          await page.locator("#boardBtn").click();
        }
        await page.locator(ride === "raik" ? "#finishAsNormal" : "#finishAsFrontRow").click();
        await choice.waitFor({state:"hidden"});
        const saved = (await entries()).find(item => item.rideId === ride);
        assert.equal(saved.status, "ridden");
        assert.equal(saved.queueVariant, ride === "raik" ? undefined : "front_row");
      }
      await start("chiapas");
      await page.locator("#boardBtn").click();
      assert.equal((await entries()).find(item => item.rideId === "chiapas").status, "ridden");
      await page.reload();
      await page.locator("#localModeBtn").click();
      await page.locator('[data-view="logView"]').click();
      assert.equal(await page.locator("#log .logItem").filter({hasText:"1. Reihe"}).count(), 2);
      assert.match(await page.locator("#log .logItem").filter({hasText:"Raik"}).innerText(), /Normal/);
      await page.locator('[data-view="homeView"]').click();
      await page.locator("#parkDayBtn").click();
      await page.locator('[data-close="recapSheet"]').first().click();
      await page.locator('[data-view="archiveView"]').click();
      await page.locator("#archiveView [data-archive-day]").first().click();
      assert.equal(await page.locator("#archiveDetailContent .protocolTimelineRow").filter({hasText:"1. Reihe"}).count(), 2);
      assert.deepEqual(errors, []);
      await page.close();
      console.log("PASS " + width + "px: timer, late row choice, cancellation, normal/first row, reload, archive and other ride.");
    }
  } finally { if (browser) await browser.close(); server.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
