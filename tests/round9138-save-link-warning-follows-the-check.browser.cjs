// Round 9138 (w15): the Save-link age warning is a claim about this row's file, so a check that finds the
// file there ends it. The row now checks its file when it finishes and again when the page is focused, and
// a good check re-bases the countdown - measured: with the file route answering 200, a row whose clock is
// pushed a minute past the fifteen minutes still says only the retention sentence, because the check keeps
// proving the file is there. The warning is not muted for good: when the check cannot reach the file the
// row says so and keeps Save.
//
// The claims: no expiry warning while the file keeps answering, Save takes the file, the app stays in front
// of the person, and a check that cannot reach the file is said on the row with Save still offered.
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
const TTL = 15 * 60 * 1000;
require('./round538-harness.cjs')(async ({ p, boot }) => {
  let starts = 0, answer = 200;
  const hits = [];
  await p.route(API + '/**', route => {
    const req = route.request(), path = new URL(req.url()).pathname;
    if (path.startsWith('/files/')) {
      hits.push([req.method(), req.resourceType()]);
      if (answer !== 200) { hits.push([req.method(), req.resourceType()]); return route.fulfill({status:answer,body:''}); }
      return route.fulfill({status:200,headers:{'content-type':'video/mp4','content-disposition':'attachment; filename="test.mp4"'},body:'fixture'});
    }
    return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(path === '/tasks' ? {id:String(++starts)} : {status:'done',file:'/files/'+path.split('/').pop(),name:'test.mp4'})});
  });
  await boot();
  await p.evaluate(() => {
    const native = HTMLAnchorElement.prototype.click;
    window.allowQueueDownload9138 = false;
    // Only the app's automatic kickoff anchor is suppressed, so the check under test is the Save itself.
    HTMLAnchorElement.prototype.click = function () { if (this.download && !window.allowQueueDownload9138 && !String(this.href).startsWith('blob:')) return; return native.call(this); };
    const realNow = Date.now;
    window.__shift9138 = 0;
    Date.now = function () { return realNow() + window.__shift9138; };
  });
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  await p.locator('#dlUrl').fill('https://fixture.example/test.mp4');
  await p.locator('#dlQAllBtn').click();
  /* The Save link's accessible name carries the fifteen-minute hint now, so the guard finds it by the mark the app puts on it. */
  const row = p.locator('#dlQ .dl-q-item'), save = row.locator('a[data-qkind="save"]');
  await save.first().waitFor({ state: 'attached' });
  const appUrl = p.url();
  const warn = /may have expired/;
  const age = async () => { await row.scrollIntoViewIfNeeded(); return (await row.locator('.st').innerText()).replace(/\s+/g, ' ').trim(); };
  const shift = ms => p.evaluate(s => { window.__shift9138 = s; }, ms);
  const focus = () => p.evaluate(() => window.dispatchEvent(new Event('focus')));

  assert.doesNotMatch(await age(), warn, 'a fresh row says nothing about expiry');
  assert.match(await age(), /keeps the last 8 files for 15 minutes/, 'it says how long the file is kept');

  // A clock a minute past the fifteen minutes does not warn while the file keeps answering: the check re-bases the countdown.
  await shift(TTL + 60000);
  await focus();
  await p.waitForTimeout(400);
  assert.doesNotMatch(await age(), warn, 'a row whose file is still there does not warn, however old the clock says it is');

  // Save still takes the file, and the app is still the page in front of the person.
  await p.evaluate(() => { window.allowQueueDownload9138 = true; });
  const [download] = await Promise.all([p.waitForEvent('download'), save.click()]);
  assert.equal(download.suggestedFilename(), 'test.mp4', 'the file the row talked about downloaded');
  assert.equal(p.url(), appUrl, 'and the app is still the page in front of the person');
  await p.waitForTimeout(600);
  assert.doesNotMatch(await age(), warn, 'a check that found the file leaves no warning behind');
  assert.equal(await save.count(), 1, 'and the row still offers Save');

  // Not muted for good: a file the check cannot reach is said on the row, and Save stays to try again.
  answer = 503;
  await shift(TTL + 60000);
  await focus();
  await p.waitForTimeout(600);
  await save.click();
  await p.waitForTimeout(800);
  assert.match(await age(), /This app cannot look at the file on the server from here/, 'a check that cannot reach the file says so: ' + await age());
  assert.equal(await save.count(), 1, 'and Save is still offered');
  assert.equal(p.url(), appUrl, 'the app never leaves the page in front');
  console.log('PASS the age warning follows the check: a live file never warns, a check that cannot reach it says so');
}).catch(error => { console.error(error); process.exitCode = 1; });
