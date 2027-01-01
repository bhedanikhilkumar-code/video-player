// Round 925: Clear is on screen only when there is something it can take.
//
// Clear was the one chip in the queue head that never hid. On an empty queue it removed nothing and said
// nothing; on a queue whose only row was running it removed nothing either, because Clear deliberately keeps
// running rows. Every other chip in that head - Start, Retry, Clear finished, Copy list, Save as text file -
// appears only in the state that needs it, and this one now does the same.
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
require('./round538-harness.cjs')(async ({ p, boot }) => {
  let n = 0, finishNext = false;
  await p.route(API + '/**', route => {
    const req = route.request(), u = new URL(req.url()).pathname;
    let body = null; try { body = req.postDataJSON(); } catch (e) {}
    if (u === '/tasks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: (body && body.type === 'info' ? 'i' : 'd') + (++n) }) });
    if (u.startsWith('/tasks/i')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, uploader: 'x', site: 'Fixture', formats: [{ id: 'best', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, fps: 30, tbr: 900, size: 4000000, note: '720p', protocol: 'https' }], subtitles: {} } }) });
    if (u.startsWith('/tasks/')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(finishNext ? { status: 'done', file: '/files/' + u.split('/').pop(), name: 'clip.mp4' } : { status: 'running', progress: 10 }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await boot();
  await p.evaluate(() => { const native = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) return; return native.call(this); }; });
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  const clear = p.locator('#dlQClear');
  const rows = () => p.evaluate(() => document.querySelectorAll('#dlQ .dl-q-item').length);

  assert.equal(await rows(), 0, 'the queue starts empty');
  assert.equal(await clear.isHidden(), true, 'and an empty queue offers nothing to clear');

  await p.locator('#dlUrl').fill('https://fixture.example/clip.mp4');
  await p.locator('#dlQAllBtn').click();
  await p.waitForTimeout(1200);
  assert.equal(await rows(), 1, 'one row is queued');
  assert.equal(await clear.isHidden(), true, 'a running row is not something Clear can take - it keeps running rows');

  finishNext = true;
  await clear.waitFor({ state: 'visible', timeout: 25000 });
  await clear.click();
  await p.waitForTimeout(500);
  assert.equal(await rows(), 0, 'Clear takes the finished row');
  assert.equal(await clear.isHidden(), true, 'and the chip goes with the row it took');
  console.log('PASS Clear shows only when there is a row it can take, and goes when it takes it');
}).catch(error => { console.error(error); process.exitCode = 1; });
