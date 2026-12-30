// Round 9294: a queue that cannot be saved says so.
//
// Round 922 made the waiting batch survive a reload by writing it to storage, and that write sat in a bare
// catch. When storage refused it, the batch was not saved and nothing was said: the person set up a queue,
// reloaded, and found it gone with no reason. The recent-downloads card lost one entry in the same situation
// (9289); this loses the work itself. The app's own storage warning now says so at the moment the write is
// refused, through the same warning the card and saveDlUrl use.
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
require('./round538-harness.cjs')(async ({ p, boot }) => {
  let n = 0;
  await p.route(API + '/**', route => {
    const req = route.request(), u = new URL(req.url()).pathname;
    let body = null; try { body = req.postDataJSON(); } catch (e) {}
    if (u === '/tasks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: (body && body.type === 'info' ? 'i' : 'd') + (++n) }) });
    if (u.startsWith('/tasks/i')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, uploader: 'x', site: 'Fixture', formats: [{ id: 'best', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, fps: 30, tbr: 900, size: 4000000, note: '720p', protocol: 'https' }], subtitles: {} } }) });
    if (u.startsWith('/tasks/')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'running', progress: 10 }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await boot();
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();

  const refused = await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-dl-queue.v1') throw new DOMException('QuotaExceededError', 'QuotaExceededError'); return real.call(this, k, v); };
    try { localStorage.setItem('vp-dl-queue.v1', '[]'); return false; } catch (e) { return true; }
  });
  assert.equal(refused, true, 'the store really does refuse a write in this page');

  await p.locator('#dlUrl').fill('https://fixture.example/one.mp4 https://fixture.example/two.mp4');
  await p.locator('#dlQAllBtn').click();
  await p.waitForFunction(() => /Could not save/.test((document.getElementById('vpToast') || {}).textContent || ''), null, { timeout: 15000 });
  assert.match(await p.evaluate(() => document.getElementById('vpToast').textContent), /browser storage is full or blocked/, 'the person is told the batch was not saved');
  assert.equal(await p.evaluate(() => localStorage.getItem('vp-dl-queue.v1')), null, 'and nothing was kept, so the warning is the only claim made');
  console.log('PASS a queue that cannot be saved puts the storage warning in front of the person');
}).catch(error => { console.error(error); process.exitCode = 1; });
