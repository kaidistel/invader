const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const { chromium } = require('playwright');
const pack = require(process.env.SPIELO_CHROMIUM || '@sparticuz/chromium');
(async()=>{
  const mime = {js:'text/javascript',html:'text/html',css:'text/css',json:'application/json',webmanifest:'application/manifest+json',svg:'image/svg+xml'};
  const server = http.createServer(async(req,res)=>{
    const filename = new URL(req.url,'http://127.0.0.1').pathname.replace(/^\//,'') || 'index.html';
    if(filename.includes('..')) return res.writeHead(403).end();
    try {const b=await fs.readFile('naehen/'+filename); res.writeHead(200,{'content-type':mime[filename.split('.').at(-1)]||'application/octet-stream'}).end(b);}
    catch {res.writeHead(404).end();}
  }).listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  let browser;
  try {
    browser=await chromium.launch({executablePath:await pack.executablePath(), args:pack.args,headless:true});
    const p=await browser.newPage({viewport:{width:320,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
    const origin='http://127.0.0.1:'+server.address().port;
    p.setDefaultTimeout(4500);
    p.on('pageerror',err=>console.error('PAGE',err.message));
    await p.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
    await p.clock.setFixedTime(new Date('2026-12-06T14:00:00Z'));
    const selectPark=async()=>{
      await p.locator('#localModeBtn').click();
      await p.locator('[data-select-venue-kind="park"]').click();
      await p.locator('.parkChoice[data-park="movie-park-germany"]').click();
    };
    const advance = async seconds => {
      const now = await p.evaluate(() => Date.now());
      await p.clock.setFixedTime(new Date(now + seconds * 1000));
    };
    const timer = p.locator('#spieloTimer'), balance = p.locator('#spieloTickets');
    await p.goto(origin+'/?dev=1');
    await selectPark();
    await balance.fill('320');
    await p.locator('#spieloTicketsSave').click();
    assert.match(await p.locator('#spieloTicketsStatus').innerText(),/gespeichert/);
    assert(await timer.isDisabled());
    await p.locator('#parkDayBtn').click();
    await timer.click();
    await advance(71);
    await p.reload();
    await p.locator('#localModeBtn').click();
    await p.waitForFunction(()=>document.querySelector('#spieloClock')?.textContent==='01:11');
    assert.equal(await balance.inputValue(),'320');
    await timer.click();
    await advance(80);
    assert.equal(await p.locator('#spieloClock').innerText(),'01:11');
    await timer.click();
    await advance(16);
    await p.locator('#parkDayBtn').click();
    assert.match(await p.locator('#recapContent').innerText(),/Spielo-Zeit\s+01:27/);
    await p.locator('[data-close="recapSheet"]').first().click();
    await p.locator('[data-view="archiveView"]').click();
    await p.locator('#archiveView [data-archive-day]').first().click();
    assert.match(await p.locator('#archiveDetailContent').innerText(),/Spielo-Zeit\s+01:27/);
    await p.reload();
    await selectPark();
    assert.equal(await balance.inputValue(),'320');
    await p.locator('#parkDayBtn').click();
    assert.equal(await p.locator('#spieloClock').innerText(),'00:00');
    console.log("PASS Movie Park Spielo: ticket persistence; timer reload, pause, multiple rounds, auto-stop, archive and per-day reset at 320px.");
  }finally{if(browser)await browser.close(); server.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
