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
  await boot();
  await p.evaluate(() => {
    const native = HTMLAnchorElement.prototype.click;
    window.allowQueueDownload8878 = false;
    HTMLAnchorElement.prototype.click = function () { if (this.download && !window.allowQueueDownload8878) return; return native.call(this); };
  });
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  await p.locator('#dlUrl').fill('https://fixture.example/test.mp4');
  await p.locator('#dlQAllBtn').click();
  const row = p.locator('#dlQ .dl-q-item'), save = row.getByRole('link',{name:'Save',exact:true});
  await save.waitFor();
  const appUrl = p.url();
  await p.evaluate(() => { const now = Date.now; Date.now = () => now() + 16*60000; window.dispatchEvent(new Event('focus')); });
  // The panel uses content-visibility: auto, so the row's text is laid out only once it is on screen.
  await row.scrollIntoViewIfNeeded();
  assert.match(await row.innerText(), /may have expired/, 'the old row warns before Save is pressed');
  assert.deepEqual(hits, [], 'aging the row makes no network request');
  await save.click();
  await row.getByText('Could not check the Save link. Try Save again.').waitFor();
  assert.equal(p.url(), appUrl); assert.equal(await save.count(),1);
  assert.deepEqual(hits,[['HEAD',503]],'a transient check does not navigate or mark the link expired');
  answer = 404;
  await save.click();
  await row.getByText('Save link is no longer available. Download again from this row.').waitFor();
  assert.deepEqual(hits,[['HEAD',503],['HEAD',404]],'an expired Save never requests the server error page by GET');
  assert.equal(p.url(),appUrl); assert.equal(await save.count(),0);
  await row.getByRole('button',{name:'Download again'}).click();
  await save.waitFor(); assert.equal(starts,2); assert.equal(await row.count(),1);
  answer = 200;
  await p.evaluate(() => { window.allowQueueDownload8878 = true; });
  const [download] = await Promise.all([p.waitForEvent('download'),save.click()]);
  assert.equal(download.suggestedFilename(),'test.mp4'); assert.equal(p.url(),appUrl);
  assert.deepEqual(hits.slice(-2),[['HEAD',200],['GET',200]]);
  console.log('PASS aging warns without polling, expired Save stays in the app, and valid Save downloads');
}).catch(error => { console.error(error); process.exitCode = 1; });
