// Round 923: the came-back sentence goes when the rows it describes stop waiting.
//
// Round 922 puts a reloaded batch back as waiting rows and says how many returned. That sentence stayed after
// the person removed every row - telling them two downloads were waiting when none were - and it could come
// back on a language pass while the queue was already running. It now goes when the queue empties, and it is
// dropped the moment a row starts.
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
const DEFAULT_LINE = "YouTube links can't be downloaded - play them in the player above. For other sites (for example TikTok, TED, SoundCloud, Streamable) paste the link here.";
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
  await p.evaluate(() => { const native = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) return; return native.call(this); }; });
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  const seed = () => p.evaluate(() => localStorage.setItem('vp-dl-queue.v1', JSON.stringify([
    { body: { type: 'download', url: 'https://fixture.example/one.mp4', kind: 'video' }, title: 'One' },
    { body: { type: 'download', url: 'https://fixture.example/two.mp4', kind: 'video' }, title: 'Two' }
  ])));
  const reload = async () => { await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 }); await p.waitForTimeout(1200); };
  const status = () => p.evaluate(() => document.getElementById('dlStatus').textContent.trim());
  const rows = () => p.evaluate(() => [...document.querySelectorAll('#dlQ .dl-q-item')].length);

  await seed();
  await reload();
  assert.equal(await rows(), 2, 'two rows came back');
  assert.match(await status(), /came back and are waiting/, 'and the line says so (' + await status() + ')');

  // Removing every row takes the sentence with them: nothing is waiting any more.
  for (let i = 0; i < 2; i++) {
    await p.locator('#dlQ .dl-q-item button[aria-label="Remove from queue"]').first().click();
    await p.waitForTimeout(300);
  }
  assert.equal(await rows(), 0, 'the queue is empty');
  assert.doesNotMatch(await status(), /came back/, 'and the line no longer claims anything is waiting (' + await status() + ')');
  assert.equal(await status(), DEFAULT_LINE, 'it is the downloader\'s own default line again');

  // Starting a row drops it too, so a language pass cannot bring it back over a running queue.
  await seed();
  await reload();
  assert.match(await status(), /came back and are waiting/, 'the line is back with the rows');
  await p.locator('#dlUrl').fill('https://fixture.example/three.mp4');
  await p.locator('#dlInfoBtn').click();
  await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
  await p.locator('#dlQAllBtn').click();
  await p.waitForTimeout(1500);
  assert.doesNotMatch(await status(), /came back/, 'a running queue is not described as waiting (' + await status() + ')');
  console.log('PASS the came-back line goes when the rows are removed and when the queue starts running');
}).catch(error => { console.error(error); process.exitCode = 1; });
