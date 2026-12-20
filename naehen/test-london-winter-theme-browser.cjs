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
    const slug="london-winter-wonderland-2026", ride="london-ww26-munich-looping";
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
      await page.waitForFunction(()=>window.NAEHEN_WINTER_SNOW?.getState().frames>=3);
      const canvas = page.locator("#winterSnowCanvas");
      assert.deepEqual(await canvas.evaluate(e=>[getComputedStyle(e).opacity,getComputedStyle(e).pointerEvents,e.dataset.snowVenue]),["0.65","none","london"]);
      assert.equal(await page.evaluate(()=>window.NAEHEN_WINTER_SNOW.getState().spriteVariants),6);
      await page.locator("#winterSnowToggle").click();
      await canvas.waitFor({state:"hidden"});
      assert.equal(await page.evaluate(()=>localStorage.getItem("naehen:london-winter-wonderland:snowfall")),"off");
      await page.locator("#winterSnowToggle").click();
      await page.emulateMedia({reducedMotion:"reduce"});
      await canvas.waitFor({state:"hidden"});
      assert.equal(await page.locator("#winterSnowToggle").isDisabled(),true);
      await page.emulateMedia({reducedMotion:"no-preference"});
      await page.locator('[data-detail-btn="'+ride+'"]').click();
      await page.waitForFunction(()=>document.querySelector("#winterSnowCanvas").dataset.detailOverlay==="true");
      assert.equal(await canvas.evaluate(e=>getComputedStyle(e).zIndex),"35");
      assert.match(await page.locator("#rideSheet .sheetCard").evaluate(e=>getComputedStyle(e).backgroundImage),/linear-gradient/);
      assert.match(await page.locator("#rideSheet .publicFairTariffs").innerText(),/£12\.00/);
      await page.locator('[data-close="rideSheet"]').first().click();
      await page.locator("#parkDayBtn").click();
      await page.locator('[data-london-offer="coaster"]').click();
      const offer=page.locator(".londonOfferDialog");
      assert.match(await offer.evaluate(e=>getComputedStyle(e).backgroundImage),/linear-gradient/);
      await offer.locator("input").fill("51,99");
      await offer.getByRole("button",{name:"Ticket speichern"}).click();
      await page.locator('[data-queue="'+ride+'"]').click();
      await page.waitForFunction(()=>document.querySelector("#winterSnowCanvas").dataset.detailOverlay==="true");
      assert.match(await page.locator("#queueSheet .sheetCard").evaluate(e=>getComputedStyle(e).backgroundImage),/linear-gradient/);
      await page.locator("#londonRideOffer").selectOption({label:"Coaster Pass · enthalten (0 €)"});
      assert.equal(await page.locator("#fairPriceInput").inputValue(),"0,00");
      await page.locator("#startQueue").click();
      const racer = "london-ww26-spinning-racer";
      await page.locator('[data-queue="'+racer+'"]').click();
      assert.match(await page.locator('label[for="fairPriceInput"]').innerText(), /£/);
      await page.locator("#fairPriceInput").fill("8.50");
      await page.locator("#startQueue").click();
      await page.locator("#parkDayBtn").click();
      await page.waitForFunction(()=>document.querySelector("#winterSnowCanvas").dataset.detailOverlay==="true");
      const receipt = page.locator("#recapSheet .fairReceipt");
      const racerRow = receipt.locator(".fairReceiptRow").filter({hasText:"Spinning Racer"});
      assert.match(await racerRow.innerText(), /£8\.50/);
      assert.match(await racerRow.innerText(), /10,16 €/);
      assert.match(await receipt.innerText(), /£60\.49/);
      assert.match(await receipt.innerText(), /72,31 €/);
      await page.locator('[data-close="recapSheet"]').first().click();
      await page.locator('[data-view="archiveView"]').click();
      await page.locator("#archiveView [data-archive-day]").first().click();
      assert.match(await page.locator("#archiveDetailSheet .fairReceipt").innerText(), /£60\.49/);
      await page.waitForFunction(()=>document.querySelector("#winterSnowCanvas").dataset.detailOverlay==="true");
      assert.equal(await page.locator("#archiveDetailSheet").getAttribute("data-protocol-season"),"london-winter");
      assert.match(await page.locator("#archiveDetailSheet .sheetCard").evaluate(e=>getComputedStyle(e).backgroundImage),/linear-gradient/);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1));
      assert.deepEqual(errors,[]);
      console.log("PASS London "+width+"px: shared snowfall, reduced motion, themed ride/queue/offers, 0 € and themed recap/archive.");
      await page.close();
    }
  } finally { if(browser) await browser.close(); server.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
