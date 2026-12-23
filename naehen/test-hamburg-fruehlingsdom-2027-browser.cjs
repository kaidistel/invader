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
    const slug="hamburg-fruehlingsdom-2027", ride="fruehlingsdom27-maverick";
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
      assert.equal(await page.locator('[data-detail-btn^="fruehlingsdom27-"]').count(),50);
      assert.equal(await page.locator(".rideBadgeNew").count(),4);
      assert.equal(await page.locator(".venueSpecialMap").isVisible(),false);
      await page.locator('[data-detail-btn="'+ride+'"]').click();
      assert.match(await page.locator("#rideSheet #rideTitle").innerText(),/Maverick/i);
      await page.locator('[data-close="rideSheet"]').first().click();
      await page.locator("#parkDayBtn").click();
      await page.locator('[data-queue="'+ride+'"]').click();
      assert.equal(await page.locator("#fairPriceInput").inputValue(),"");
      await page.locator("#fairPriceInput").fill("7,50");
      await page.locator("#startQueue").click();
      await page.locator("#parkDayBtn").click();
      assert.match(await page.locator("#recapSheet .fairReceipt").innerText(),/7,50 €/);
      await page.locator('[data-close="recapSheet"]').first().click();
      await page.locator('[data-view="archiveView"]').click();
      await page.locator("#archiveView [data-archive-day]").first().click();
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1));
      assert.deepEqual(errors,[]);
      console.log("PASS Frühlingsdom "+width+"px: picker, all entries, premiere badges, ride detail, blank price, receipt and archive.");
      await page.close();
    }
  } finally { if(browser) await browser.close(); server.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
