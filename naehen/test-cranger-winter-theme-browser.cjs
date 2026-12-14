"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const http = require("node:http");
const path = require("node:path");
const { chromium } = require("playwright");

(async () => {
  const mime = {js:"text/javascript",html:"text/html",css:"text/css",json:"application/json",webmanifest:"application/manifest+json",svg:"image/svg+xml"};
  const server = http.createServer(async (req,res) => {
    try {
      const file = path.resolve(__dirname, "." + new URL(req.url,"http://localhost").pathname.replace(/^\/$/,"/index.html"));
      if (!file.startsWith(__dirname + path.sep)) return res.writeHead(403).end();
      const contents = await fs.readFile(file);
      res.writeHead(200,{"content-type":mime[file.split(".").at(-1)]||"application/octet-stream"}).end(contents);
    } catch { if (!res.headersSent) res.writeHead(404); res.end(); }
  }).listen(0,"127.0.0.1");
  await new Promise(resolve => server.once("listening",resolve));
  let browser;
  try {
    browser = await chromium.launch({executablePath:process.env.CHROMIUM || undefined,args:["--no-sandbox"]});
    const origin="http://127.0.0.1:"+server.address().port;
    const slug="cranger-weihnachtszauber-2026", ride="crange-weihnacht26-konga";
    const other="london-winter-wonderland-2026";
    const crangeKey="naehen:cranger-weihnachtszauber:snowfall";
    for (const width of [320,390]) {
      const page = await browser.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:"block"});
      const errors = [];
      page.setDefaultTimeout(7500);
      page.on("pageerror",error=>errors.push(error.message));
      await page.route("**/*",route=>route.request().url().startsWith(origin)?route.continue():route.abort());
      await page.goto(origin+"/?dev=1");
      await page.locator("#localModeBtn").click();
      await page.locator('[data-select-venue-kind="fair"]').click();
      await page.locator('.parkChoice[data-park="'+slug+'"]').click();
      const canvas = page.locator("#winterSnowCanvas");
      const snow = () => canvas.evaluate(e=>[getComputedStyle(e).opacity,getComputedStyle(e).pointerEvents,e.dataset.snowVenue]);
      const assertOverlay = () => page.waitForFunction(()=>document.querySelector("#winterSnowCanvas").dataset.detailOverlay==="true");
      const assertTheme = async id => assert.match(await page.locator("#"+id+" .sheetCard").evaluate(e=>getComputedStyle(e).backgroundImage),/linear-gradient/);
      await page.waitForFunction(()=>window.NAEHEN_WINTER_SNOW?.getState().frames>=3);
      assert.deepEqual(await snow(),["0.65","none","crange"]);
      assert.equal(await page.evaluate(()=>window.NAEHEN_WINTER_SNOW.getState().spriteVariants),6);
      assert.equal(await page.locator('[data-detail-btn="crange-weihnacht26-space-x"]').count(),0);
      assert.equal(await page.locator('[data-detail-btn="crange-weihnacht26-international-wheel"]').count(),1);
      await page.locator("#winterSnowToggle").click();
      await canvas.waitFor({state:"hidden"});
      assert.equal(await page.evaluate(key=>localStorage.getItem(key),crangeKey),"off");
      await page.locator("#winterSnowToggle").click();
      await page.emulateMedia({reducedMotion:"reduce"});
      await canvas.waitFor({state:"hidden"});
      assert.equal(await page.locator("#winterSnowToggle").isDisabled(),true);
      await page.emulateMedia({reducedMotion:"no-preference"});
      await page.locator('[data-detail-btn="'+ride+'"]').click();
      await assertOverlay();
      assert.equal(await canvas.evaluate(e=>getComputedStyle(e).zIndex),"35");
      assert.match(await page.locator("#rideSheet #rideTitle").innerText(),/KONGA/);
      await assertTheme("rideSheet");
      await page.locator('[data-close="rideSheet"]').first().click();
      await page.locator("#parkDayBtn").click();
      await page.locator('[data-queue="'+ride+'"]').click();
      await assertOverlay();
      await assertTheme("queueSheet");
      await page.locator("#fairPriceInput").fill("7,50");
      await page.locator("#startQueue").click();
      await page.locator("#parkDayBtn").click();
      await assertOverlay();
      await assertTheme("recapSheet");
      assert.match(await page.locator("#recapSheet .fairReceipt").innerText(),/7,50 €/);
      assert.equal(await page.locator("#recapSheet .fairReceipt").evaluate(e=>getComputedStyle(e).backgroundColor),"rgb(232, 244, 252)");
      await page.locator('[data-close="recapSheet"]').first().click();
      await page.locator('[data-view="archiveView"]').click();
      await page.locator("#archiveView [data-archive-day]").first().click();
      await assertOverlay();
      assert.equal(await page.locator("#archiveDetailSheet").getAttribute("data-protocol-season"),"crange-winter");
      await assertTheme("archiveDetailSheet");
      await page.locator('[data-close="archiveDetailSheet"]').first().click();
      await page.locator("#parkSwitchBtn").click();
      if (await page.locator('[data-select-venue-kind="fair"]').isVisible()) await page.locator('[data-select-venue-kind="fair"]').click();
      await page.locator('.parkChoice[data-park="'+other+'"]').click();
      await page.waitForFunction(()=>document.querySelector("#winterSnowCanvas").dataset.snowVenue==="london");
      await page.locator('[data-view="allDaysView"]').click();
      await page.locator('#allDaysView [data-all-days-id][data-protocol-park="'+slug+'"]').click();
      await assertOverlay();
      assert.deepEqual(await snow(),["0.65","none","crange"]);
      await assertTheme("archiveDetailSheet");
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1));
      assert.deepEqual(errors,[]);
      console.log("PASS Crange "+width+"px: lineup, snow toggle/reduced motion, ride and payment sheets, receipt and themed archive from London.");
      await page.close();
    }
  } finally { if(browser) await browser.close(); server.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
