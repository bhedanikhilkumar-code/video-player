// Round 9311: the queue's Save as text file chip is on screen when the queue holds something.
//
// The chip was painted once at load and again on a language pass, but never from the queue's own render. At load the
// queue is empty, so it was hidden - and it stayed hidden however many links were queued. The feature was
// unreachable unless the person happened to switch language, while Copy list beside it appeared normally because its
// render was wired in. This is the same call the Copy chip already had.
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
require('./round538-harness.cjs')(async ({ p, boot }) => {
  let n = 0;
  await p.route(API + '/**', route => {
    const req = route.request(), u = new URL(req.url()).pathname;
    let body = null; try { body = req.postDataJSON(); } catch (e) {}
    if (u === '/tasks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: (body && body.type === 'info' ? 'i' : 'd') + (++n) }) });
    if (u.startsWith('/tasks/')) { const id = u.split('/').pop(); return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', progress: 100, result: { title: 'Track ' + id, formats: [{ kind: 'video', url: '/files/' + id, label: 'video' }], items: [] }, file: '/files/' + id, name: 'track-' + id + '.mp3' }) }); }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await boot();
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  const toastText = () => p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');

  assert.equal(await p.evaluate(() => document.getElementById('dlQTxtBtn').hidden), true, 'an empty queue has no chip to offer');

  await p.locator('#dlUrl').fill('https://fixture.example/clip.mp4');
  await p.locator('#dlQAllBtn').click();
  await p.locator('#dlQTxtBtn').waitFor({ state: 'visible', timeout: 20000 });
  assert.equal(await p.evaluate(() => document.getElementById('dlQCopyBtn').hidden), false, 'Copy list is on screen too, as it always was');

  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#dlQTxtBtn').click()]);
  assert.match(await toastText(), /Download queue saved as a text file/, 'and pressing it saves the list (' + await toastText() + ')');
  assert.match(String(download.suggestedFilename()), /video-player-downloads\.txt/, 'as the same file the feature always wrote: ' + download.suggestedFilename());

  // The failed-save sentence from 9310 is what this chip shows when the file cannot be made.
  await p.evaluate(() => { URL.createObjectURL = function () { throw new Error('no blob'); }; });
  await p.locator('#dlQTxtBtn').click();
  await p.waitForFunction(() => /Could not save the text file/.test((document.getElementById('vpToast') || {}).textContent || ''), null, { timeout: 8000 });
  const failed = await toastText();
  assert.doesNotMatch(failed, /Could not copy/, 'a failed save on this chip is not called a copy (' + failed + ')');
  console.log('PASS the queue Save as text file chip appears with the queue, saves the list, and names a failed save');
}).catch(error => { console.error(error); process.exitCode = 1; });
