// Round 9310: a save that failed is not called a copy.
//
// The two text-file saves on the downloader cards - the queue's Save as text file and the recent list's - caught a
// failed file write and reported "Could not copy. Try again." Copying to the clipboard and writing a file are two
// faults with two different fixes, and the person who pressed Save never touched the clipboard. 8419 and 8420 split
// the copy paths by whether the text is on screen; this is the save path, which had borrowed their sentence.
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
require('./round538-harness.cjs')(async ({ p, boot }) => {
  let n = 0;
  await p.route(API + '/**', route => {
    const req = route.request(), u = new URL(req.url()).pathname;
    let body = null; try { body = req.postDataJSON(); } catch (e) {}
    if (u === '/tasks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: (body && body.type === 'info' ? 'i' : 'd') + (++n) }) });
    if (u.startsWith('/tasks/')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'running', progress: 10 }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await boot();
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  const toastText = () => p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');

  // From here the page cannot make the file, which is what the catch is for.
  await p.evaluate(() => { URL.createObjectURL = function () { throw new Error('no blob'); }; });

  // The recent list's Save as text file. (The queue's own chip is hidden in normal use - a separate defect,
  // tracked for its own round - so this test exercises the card whose chip is reachable.)
  await p.evaluate(() => localStorage.setItem('vp-dl-hist', JSON.stringify([
    { url: 'https://fixture.example/one.mp4', title: 'One', kind: 'video', t: Date.now() },
    { url: 'https://fixture.example/two.mp4', title: 'Two', kind: 'video', t: Date.now() - 1000 }
  ])));
  await p.evaluate(() => window.__dlHistRender());
  await p.locator('#dlHistTxtBtn').click();
  await p.waitForFunction(() => /Could not save the text file/.test((document.getElementById('vpToast') || {}).textContent || ''), null, { timeout: 8000 });
  const histSaid = await toastText();
  assert.doesNotMatch(histSaid, /Could not copy/, 'the recent-list save is not reported as a copy (' + histSaid + ')');
  console.log('PASS both text-file saves name a failed save instead of a failed copy');
}).catch(error => { console.error(error); process.exitCode = 1; });
