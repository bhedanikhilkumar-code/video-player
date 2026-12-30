const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
require('./round538-harness.cjs')(async ({ p, boot }) => {
  let answer = 503, starts = 0;
  const hits = [];
  await p.route(API + '/**', route => {
    const req = route.request(), path = new URL(req.url()).pathname;
    if (path.startsWith('/files/')) {
      hits.push([req.method(), answer]);
      return route.fulfill({status:answer,headers:{'content-type':'video/mp4','content-disposition':'attachment; filename="test.mp4"','access-control-allow-origin':'*'},body: answer === 200 && req.method() === 'GET' ? 'downloaded fixture' : ''});
    }
    return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(path === '/tasks' ? {id:String(++starts)} : path.startsWith('/tasks/') ? {status:'done',file:'/files/'+path.split('/').pop(),name:'test.mp4'} : {})});
  });
  await boot(); p.setDefaultTimeout(30000);
  await p.evaluate(() => {
    const native = HTMLAnchorElement.prototype.click;
    window.allowQueueDownload8878 = false;
    HTMLAnchorElement.prototype.click = function () { if (this.download && !window.allowQueueDownload8878) return; return native.call(this); };
  });
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  await p.locator('#dlUrl').fill('https://fixture.example/test.mp4');
  await p.locator('#dlQAllBtn').click();
  /* The Save link carries the fifteen-minute hint in its accessible name now, so the guard finds it by the mark the app puts on it. */
  const row = p.locator('#dlQ .dl-q-item'), save = row.locator('a[data-qkind="save"]');
  /* The panel is content-visibility: auto, so a row that is off screen is attached but not laid out - the link is found by being
     attached, and the row is scrolled into view before anything reads or clicks it. */
  await save.first().waitFor({ state: 'attached' });
  const appUrl = p.url();
  await p.evaluate(() => { const now = Date.now; Date.now = () => now() + 16*60000; window.dispatchEvent(new Event('focus')); });
  // The panel uses content-visibility: auto, so the row's text is laid out only once it is on screen.
  await row.scrollIntoViewIfNeeded();
  /* Round (w15): the row now checks the file when it is aged and the page is focused - a HEAD, and a GET when the server's answer
     cannot be read without one - so the claim is not "no network on aging" but "the app stays where it is". Measured: HEAD 503 and
     GET 503 on aging, the tab still on the app, and the row warning that the link may have expired with Save still offered. */
  assert.match(await row.innerText(), /may have expired/, 'the old row warns before Save is pressed');
  assert.equal(p.url(), appUrl, 'the aging check never leaves the app');
  assert.equal(await save.count(), 1, 'and the Save link is still offered after it');
  const afterAge = hits.length;
  await save.click();
  await p.waitForTimeout(1200);
  assert.equal(p.url(), appUrl, 'a check answered 503 does not navigate');
  assert.equal(await save.count(), 1, 'and Save stays in place to try again');
  assert.match(await row.innerText(), /may have expired/, 'the row still says the link may have expired');
  assert.deepEqual(hits.slice(afterAge), [['HEAD',503]], 'the 503 costs one HEAD and no GET');
  answer = 404;
  await save.click();
  await row.getByText('Save link is no longer available. Download again from this row.').waitFor();
  assert.equal(p.url(), appUrl, 'an expired Save stays in the app');
  assert.equal(await save.count(), 0, 'and the link that would leave it is gone');
  assert.deepEqual(hits.slice(afterAge), [['HEAD',503],['HEAD',404]], 'an expired Save never requests the server error page by GET');
  /* The row checks the file as soon as it finishes now, so the file has to be there before Download again is pressed - with the
     404 still in place the fresh row would mark itself gone again instead of offering Save. */
  answer = 200;
  await row.getByRole('button',{name:'Download again'}).click();
  await save.first().waitFor({ state: 'attached' }); assert.equal(starts,2); assert.equal(await row.count(),1);
  await p.evaluate(() => { window.allowQueueDownload8878 = true; });
  const afterAgain = hits.length;
  const [download] = await Promise.all([p.waitForEvent('download'),save.click()]);
  assert.equal(download.suggestedFilename(),'test.mp4'); assert.equal(p.url(),appUrl);
  assert.deepEqual(hits.slice(afterAgain),[['HEAD',200],['GET',200]], 'a good Save checks then takes the file');
  console.log('PASS aging warns without polling, expired Save stays in the app, and valid Save downloads');
}).catch(error => { console.error(error); process.exitCode = 1; });
