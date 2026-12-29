// Round 928: the recent list says when it could not save.
//
// A finished download is written to the recent-downloads list, and that write sat in a bare catch: when storage
// refused it, the download had finished, the card stayed empty, and nothing was said. The card's own clear button
// already puts the app's storage warning in front of the person when a removal is refused (8245), and the
// downloader's saveDlUrl already warns on a refused write - the add now does too, so a person who sees the list
// stay empty is told why instead of wondering.
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
require('./round538-harness.cjs')(async ({ p, boot }) => {
  let n = 0;
  await p.route(API + '/**', route => {
    const req = route.request(), u = new URL(req.url()).pathname;
    let body = null; try { body = req.postDataJSON(); } catch (e) {}
    if (u === '/tasks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: (body && body.type === 'info' ? 'i' : 'd') + (++n) }) });
    if (u.startsWith('/tasks/i')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, uploader: 'x', site: 'Fixture', formats: [{ id: 'best', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, fps: 30, tbr: 900, size: 4000000, note: '720p', protocol: 'https' }], subtitles: {} } }) });
    if (u.startsWith('/tasks/')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', file: '/files/' + u.split('/').pop(), name: 'clip.mp4' }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await boot();
  await p.evaluate(() => { const native = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) return; return native.call(this); }; });
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();

  // Storage refuses this one store, the way a full or blocked device does.
  const refused = await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-dl-hist') throw new DOMException('QuotaExceededError', 'QuotaExceededError'); return real.call(this, k, v); };
    try { localStorage.setItem('vp-dl-hist', '[]'); return false; } catch (e) { return true; }
  });
  assert.equal(refused, true, 'the store really does refuse a write in this page');

  await p.locator('#dlUrl').fill('https://fixture.example/clip.mp4');
  await p.locator('#dlQAllBtn').click();
  // The warning is raised after the app's own short delay, so the wait is the assertion's tolerance, not a sleep.
  await p.waitForFunction(() => /Could not save/.test((document.getElementById('vpToast') || {}).textContent || ''), null, { timeout: 15000 });
  assert.match(await p.evaluate(() => document.getElementById('vpToast').textContent), /browser storage is full or blocked/, 'the person is told why the list stayed empty');
  assert.equal(await p.evaluate(() => document.querySelectorAll('#dlHist li').length), 0, 'and the card claims nothing it did not keep');
  console.log('PASS a refused save puts the storage warning in front of the person and the card claims nothing');
}).catch(error => { console.error(error); process.exitCode = 1; });
