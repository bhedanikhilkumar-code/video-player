// Round 924: the queue has the control its own sentence names.
//
// Round 922 puts a reloaded batch back as waiting rows and says how many returned - but nothing on the card
// could start them. A row only began when the person added another item or retried a failure, so a restored
// batch sat there saying it was waiting with no way to begin. This adds the chip the sentence names, and it is
// on screen exactly when there is a waiting row and nothing is running.
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
require('./round538-harness.cjs')(async ({ p, boot }) => {
  let n = 0, starts = 0, finishNext = false;
  await p.route(API + '/**', route => {
    const req = route.request(), u = new URL(req.url()).pathname;
    let body = null; try { body = req.postDataJSON(); } catch (e) {}
    if (u === '/tasks') { const info = body && body.type === 'info'; if (!info) starts++; return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: (info ? 'i' : 'd') + (++n) }) }); }
    if (u.startsWith('/tasks/i')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, uploader: 'x', site: 'Fixture', formats: [{ id: 'best', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, fps: 30, tbr: 900, size: 4000000, note: '720p', protocol: 'https' }], subtitles: {} } }) });
    if (u.startsWith('/tasks/')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(finishNext ? { status: 'done', file: '/files/' + u.split('/').pop(), name: 'clip.mp4' } : { status: 'running', progress: 10 }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await boot();
  await p.evaluate(() => { const native = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) return; return native.call(this); }; });
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  const seed = () => p.evaluate(() => localStorage.setItem('vp-dl-queue.v1', JSON.stringify([
    { body: { type: 'download', url: 'https://fixture.example/one.mp4', kind: 'video' }, title: 'One' },
    { body: { type: 'download', url: 'https://fixture.example/two.mp4', kind: 'video' }, title: 'Two' }
  ])));
  const reload = async () => { await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 }); await p.waitForTimeout(1200); };
  const start = p.locator('#dlQStart');

  await seed();
  await reload();
  await start.waitFor({ state: 'visible', timeout: 10000 });
  assert.equal(await start.textContent(), 'Start downloads', 'the chip the sentence names is on screen');
  assert.match(await p.evaluate(() => document.getElementById('dlStatus').textContent), /Tap Start downloads/, 'and the line points at it');

  const before = starts;
  await start.click();
  await p.waitForTimeout(1500);
  assert.equal(starts, before + 1, 'pressing it starts a download');
  assert.equal(await start.isHidden(), true, 'and it goes while the queue is running');

  // Nothing waiting, nothing to start: the same reload with an empty store.
  await p.evaluate(() => localStorage.setItem('vp-dl-queue.v1', JSON.stringify([])));
  await reload();
  assert.equal(await p.evaluate(() => document.getElementById('dlQStart').hidden), true, 'an empty queue has no Start chip');
  assert.equal(await p.evaluate(() => document.getElementById('dlQStart').textContent), 'Start downloads', 'and the chip keeps its label for when it is needed');
  console.log('PASS the queue offers Start downloads when rows are waiting, starts them, and hides when nothing waits');
}).catch(error => { console.error(error); process.exitCode = 1; });
