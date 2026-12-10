const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const http = require("node:http");
const path = require("node:path");
const vm = require("node:vm");
const { chromium } = require("playwright");

(async () => {
  const sandbox = { window: {} };
  vm.runInNewContext(await fs.readFile(path.join(__dirname, "karls-oberhausen-config.js"), "utf8"), sandbox);
  const { park, rides, worlds } = sandbox.window.NAEHEN_KARLS_OBERHAUSEN;
  assert.equal(park.kind, "park");
  assert.equal(park.liveDataUrl, null);
  assert.equal(new Set(rides.map(r => r.id)).size, rides.length);
  assert.deepEqual(Array.from(rides.filter(r => r.priceEuro !== null), r => r.priceEuro), [4,5,4,4,3.5,3,3,3]);
  assert.equal(new Set(rides.map(r => worlds[r.id].artUrl)).size, rides.length);
  for (const ride of rides) {
    const fallback = ride.imageFallbackUrls[0];
    assert.match(fallback, new RegExp("^\\./assets/" + ride.id + "\\.svg$"));
    assert.match(await fs.readFile(path.join(__dirname, fallback), "utf8"), /<svg[\s\S]*ILLUSTRATION/);
    if (worlds[ride.id].artUrl.startsWith("https:")) assert.ok(worlds[ride.id].imageSourceUrl);
    else assert.match(worlds[ride.id].line, /Illustration/);
  }
  const mime = {js:"text/javascript",html:"text/html",css:"text/css",json:"application/json",webmanifest:"application/manifest+json",svg:"image/svg+xml"};
  const server = http.createServer(async (req, res) => {
    const filename = new URL(req.url, "http://localhost").pathname.slice(1) || "index.html";
    try {
      const file = path.join(__dirname, filename);
      if (!file.startsWith(__dirname + path.sep)) return res.writeHead(403).end();
      const body = await fs.readFile(file);
      res.writeHead(200, {"content-type":mime[filename.split(".").at(-1)] || "application/octet-stream"}).end(body);
    } catch { res.writeHead(404).end(); }
  }).listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  const origin = "http://127.0.0.1:" + server.address().port;
  let browser;
  try {
    browser = await chromium.launch({executablePath:process.env.CHROMIUM || "/usr/bin/chromium", args:["--no-sandbox"]});
    for (const width of [360,390,430]) {
      const page = await browser.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
      const errors = [];
      page.setDefaultTimeout(5500);
      page.on("pageerror", e => errors.push(e.message));
      await page.route("**/*", route => route.request().url().startsWith(origin) ? route.continue() : route.abort());
      await page.goto(origin + "/?dev=1");
      await page.locator("#localModeBtn").click();
      await page.locator('[data-select-venue-kind="fair"]').click();
      assert.equal(await page.locator('[data-park="karls-oberhausen"]').count(), 0);
      await page.locator("#venueKindBack").click();
      await page.locator('[data-select-venue-kind="park"]').click();
      await page.locator('[data-park="karls-oberhausen"]').click();
      const id = "karls-obh-erdbeer-doener";
      const card = page.locator('article[data-world="' + id + '"]');
      assert.match(await card.innerText(), /Erdbeer-Döner[\s\S]*5,00\s*€/);
      assert.match(await page.locator('article[data-world="karls-obh-bumper-cars"]').innerText(), /Vor Ort prüfen/);
      assert.equal(await page.locator("#rides article.ride").count(), rides.length);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      if (width === 390) {
        for (const ride of rides) {
          const tile = page.locator('article[data-world="' + ride.id + '"]');
          const picture = tile.locator("img.rideArt");
          await picture.scrollIntoViewIfNeeded();
          await picture.evaluate(async img => {
            if (!img.complete || !img.naturalWidth) await new Promise((resolve, reject) => {
              const timer = setTimeout(() => reject(new Error("Card image did not load")), 3500);
              img.addEventListener("load", () => { clearTimeout(timer); resolve(); }, { once:true });
            });
          });
          assert.match(await picture.getAttribute("src"), new RegExp(ride.id + "\\.svg$"));
          await tile.locator("[data-detail-btn]").click();
          await page.waitForFunction(id => {
            const img = document.querySelector("#worldArtImage");
            return img?.complete && img.naturalWidth && img.src.endsWith(id + ".svg");
          }, ride.id);
          await page.locator('[data-close="rideSheet"]').click();
        }
      }
      await card.locator("[data-detail-btn]").click();
      assert.match(await page.locator("#rideExtraFacts").innerText(), /Einzelpreis laut Karls\s*5,00\s*€/i);
      await page.goBack();
      await page.locator("#parkDayBtn").click();
      if (width === 390) {
        // Seed the same completed non-ride that the cloud sync supplies.
        await page.evaluate(() => {
          const slug = "karls-oberhausen";
          const day = JSON.parse(localStorage.getItem("naehen:parkDay:" + slug));
          const now = Date.now();
          localStorage.setItem("naehen:sessions:" + slug, JSON.stringify([{
            id:"fixture-food", rideId:"wintershow-karls-obh-erdbeerdoener-essen",
            rideName:"Erdbeerdöner gegessen", parkSlug:slug, parkDayId:day.id,
            type:"regular", posted:null, priceEuro:null, duration:null,
            startedAt:now, endedAt:now, status:"ridden", synced:true
          }]));
        });
        await page.reload();
        await page.locator("#localModeBtn").click();
        await page.locator("#karlsFoodStat").waitFor();
        assert.match(await page.locator("#karlsFoodStat").innerText(), /1× Essen/);
        assert.equal(await page.locator("#ridesToday").innerText(), "0×");
        assert.equal(await page.locator("#showsToday").textContent(), "0×");
        await page.locator('[data-view="logView"]').click();
        const log = await page.locator("#log").innerText();
        assert.match(log, /Erdbeerdöner gegessen/);
        assert.match(log, /Essen/);
        assert.doesNotMatch(log, /Wintershow|Direkt nochmal/);
        await page.locator('[data-view="homeView"]').click();
      }
      const ride = async (value) => {
        await card.locator("[data-queue]").click();
        assert.equal(await page.locator("#fairPriceInput").inputValue(), "");
        assert.equal(await page.locator("#postedWaitField").isVisible(), false);
        assert.match(await page.locator(".fairPriceHint").innerText(), /5,00\s*€/);
        await page.locator("#fairPriceInput").fill(value);
        await page.locator("#startQueue").click();
        await page.locator("#boardBtn").click();
      };
      await ride("4,50");
      await ride("0");
      await ride("");
      await page.locator("#parkDayBtn").click();
      await page.locator('[data-close="recapSheet"]').first().click();
      await page.locator('[data-view="archiveView"]').click();
      await page.locator("#archiveView [data-archive-day]").first().click();
      const archive = page.locator("#archiveDetailContent");
      if (width === 390) {
        const archiveText = await archive.innerText();
        assert.match(archiveText, /Erdbeerdöner gegessen/);
        assert.match(archiveText, /1×\s+Essen/);
        assert.doesNotMatch(archiveText, /Wintershow|Shows gesehen/);
      }
      assert.match(await archive.innerText(), /Gezahlt: 4,50\s*€/);
      assert.match(await archive.innerText(), /Gezahlt: 0,00\s*€/);
      assert.equal((await archive.innerText()).match(/Gezahlt:/g).length, 2);
      const archiveArt = archive.locator('img.protocolPhoto[data-protocol-ride="' + id + '"]').first();
      await archiveArt.scrollIntoViewIfNeeded();
      await page.waitForFunction(el => el.complete && el.naturalWidth && el.src.endsWith(".svg"), await archiveArt.elementHandle());
      assert.deepEqual(errors, []);
      await page.close();
      console.log("PASS Karls Oberhausen: picker, prices, details, timers and archive at " + width + "px");
    }
  } finally { if (browser) await browser.close(); server.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
