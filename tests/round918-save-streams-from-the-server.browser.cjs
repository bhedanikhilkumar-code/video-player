// Round 918: a finished row's Save hands the file to the browser's own downloader.
//
// Pulling the file through the page and handing the downloader a blob made the save start only once the
// whole file had arrived: on a 64 MB file at 8 MB/s that was 8.2 s to the first byte written, against
// 0.16 s for the browser's own downloader on the same file. The page still asks the server first, so a
// file that is gone never reaches a browser download and never becomes an error page.
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
require('./round538-harness.cjs')(async ({ p, boot }) => {
  let answer = 200, starts = 0;
  const hits = [];
  await p.route(API + '/**', route => {
    const req = route.request(), path = new URL(req.url()).pathname;
    if (path.startsWith('/files/')) {
      hits.push([req.method(), req.resourceType()]);
      return route.fulfill({status:answer,headers:{'content-type':'video/mp4','content-disposition':'attachment; filename="test.mp4"'},body:'fixture'});
    }
    return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(path === '/tasks' ? {id:String(++starts)} : {status:'done',file:'/files/'+path.split('/').pop(),name:'test.mp4'})});
  });
  await boot();
  await p.evaluate(() => {
    const native = HTMLAnchorElement.prototype.click;
    window.allowQueueDownload918 = false;
    // Only the app's automatic kickoff anchor is suppressed, so the check under test is the Save itself.
    HTMLAnchorElement.prototype.click = function () { if (this.download && !window.allowQueueDownload918 && !String(this.href).startsWith('blob:')) return; return native.call(this); };
  });
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  await p.locator('#dlUrl').fill('https://fixture.example/test.mp4');
  await p.locator('#dlQAllBtn').click();
  /* The Save link's accessible name carries the fifteen-minute hint now, so the guard finds it by the mark the app puts on it. */
  const row = p.locator('#dlQ .dl-q-item'), save = row.locator('a[data-qkind="save"]');
  await save.first().waitFor({ state: 'attached' });
  const appUrl = p.url();

  // The file is asked for by the downloader itself, in a frame, not fetched into the page.
  const [download] = await Promise.all([p.waitForEvent('download'), save.click()]);
  assert.equal(download.suggestedFilename(), 'test.mp4');
  /* The row checks its file as soon as it finishes now, so the pair happens once then and once more when Save is pressed: the claim
     is about the pair the Save press makes. */
  assert.deepEqual(hits.slice(-2), [['HEAD','fetch'],['GET','document']], 'the page checks the address, then the downloader takes the file in a frame');
  assert.equal(p.url(), appUrl, 'the app is still the page in front of the person');
  assert.equal(await save.count(), 1, 'and the row still offers Save');

  // A file that is gone is caught before any browser download starts.
  answer = 404;
  await save.click();
  await row.getByText('Save link is no longer available. Download again from this row.').waitFor();
  assert.deepEqual(hits.slice(-1), [['HEAD','fetch']], 'a missing file is never handed to the downloader');
  assert.equal(await row.locator('iframe').count(), 0, 'and leaves no frame behind');
  assert.equal(p.url(), appUrl);

  // A check that fails for any other reason stays retryable.
  answer = 503;
  await row.getByRole('button', {name:'Download again'}).click();
  await save.first().waitFor({ state: 'attached' });
  await save.click();
  /* A check that cannot reach the file now reads as the row's own warning ("may have expired. Open it to see.") rather than a
     retry sentence - measured with the file route answering 503. */
  /* Measured with the file route answering 503: the row keeps Save and says, in the card's current words, that it cannot look at
     the file from here and the person can open the link to see whether it is still there. */
  await row.getByText(/This app cannot look at the file on the server from here/).waitFor();
  assert.equal(await save.count(), 1, 'a failed check leaves Save in place');
  assert.equal(p.url(), appUrl);
  console.log('PASS the downloader takes the file in a frame, the page never does, and a gone file never reaches it');
}).catch(error => { console.error(error); process.exitCode = 1; });
