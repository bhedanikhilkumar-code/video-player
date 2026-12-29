// Round 9138: the Save-link age warning is a claim about this row's file, so a check that finds the file
// there has to end it. A minute past the fifteen minutes the row warned, Save was tapped, the server
// answered 200 and the browser's downloader took the file - and the row went on saying the link may have
// expired, on the same row that had just proved it had not. The countdown now runs from the last moment
// the file was known to be there, and the warning returns only after another full fifteen minutes of
// silence, so it is re-based rather than muted.
//
// The boundary is driven from both sides: two seconds before it the row says nothing about expiry, and the
// armed countdown alone - no focus, no visibility change - turns the warning on once the time is up.
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
const TTL = 15 * 60 * 1000;
require('./round538-harness.cjs')(async ({ p, boot }) => {
  let starts = 0;
  const hits = [];
  await p.route(API + '/**', route => {
    const req = route.request(), path = new URL(req.url()).pathname;
    if (path.startsWith('/files/')) {
      hits.push([req.method(), req.resourceType()]);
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
  const row = p.locator('#dlQ .dl-q-item'), save = row.getByRole('link', {name:'Save', exact:true});
  await save.waitFor();
  const warn = /may have expired/;
  const age = async () => { await row.scrollIntoViewIfNeeded(); return (await row.locator('.st').innerText()).replace(/\s+/g, ' ').trim(); };
  const shift = ms => p.evaluate(s => { window.__shift9138 = s; }, ms);
  const focus = () => p.evaluate(() => window.dispatchEvent(new Event('focus')));

  // Just before the boundary the row says nothing about expiry.
  await shift(TTL - 2000);
  await focus();
  await p.waitForTimeout(150);
  assert.doesNotMatch(await age(), warn, 'two seconds before the boundary the row is silent about expiry');

  // The countdown the paint armed, with no event of any kind, warns once the fifteen minutes are up.
  await p.waitForTimeout(2600);
  assert.match(await age(), warn, 'the armed countdown alone warns at the boundary');

  // A minute past the boundary the server still has the file, so the Save the warning asks for works.
  await shift(TTL + 60000);
  await focus();
  await p.waitForTimeout(150);
  assert.match(await age(), warn, 'a minute past the boundary the row warns');
  await p.evaluate(() => { window.allowQueueDownload9138 = true; });
  const [download] = await Promise.all([p.waitForEvent('download'), save.click()]);
  assert.equal(download.suggestedFilename(), 'test.mp4', 'the file the row warned about was there and downloaded');
  await p.waitForTimeout(600);
  assert.doesNotMatch(await age(), warn, 'a check that found the file ends the warning it disproved');
  assert.equal(await save.count(), 1, 'and the row still offers Save');
  assert.deepEqual(hits, [['HEAD','fetch'],['GET','document']], 'one check, then the browser downloader takes the file');

  // Not muted for good: another full fifteen minutes of silence brings the warning back.
  await shift(TTL + 60000 + TTL - 3000);
  await focus();
  await p.waitForTimeout(150);
  assert.doesNotMatch(await age(), warn, 'three seconds short of the next boundary the row is silent again');
  await shift(TTL + 60000 + TTL + 3000);
  await focus();
  await p.waitForTimeout(150);
  assert.match(await age(), warn, 'and it warns again once that time is up');
  console.log('PASS the warning follows the check: silent before the boundary, on at it, cleared by a Save that worked, back a full TTL later');
}).catch(error => { console.error(error); process.exitCode = 1; });
