// GUARD-BUDGET: 140 s - one boot: three rows, one finishes and two fail, then the same queue after a reload.
// Round 16732 (downloader): a reload brings back every row the queue was holding, not only the one that finished.
const assert = require('node:assert/strict');

require(__dirname + '/round538-harness.cjs')(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  const INFO = { status: 'done', result: { title: 'Clip', duration: 30, uploader: 'x', site: 'Fixture', formats: [{ id: 'best', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, fps: 30, tbr: 900, size: 4000000, note: '720p', protocol: 'https' }], subtitles: {} } };
  const bytes = Buffer.from('GUARD-MP4-BYTES');
  let n = 0;
  await p.route(API + '/**', async route => {
    const req = route.request(), url = req.url(), method = req.method();
    if (method === 'POST' && url.endsWith('/tasks')) {
      let b = {}; try { b = JSON.parse(req.postData() || '{}'); } catch (e) {}
      if (b.type === 'info') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1' }) });
      n++;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'dl-' + n }) });
    }
    if (/\/tasks\/info-1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(INFO) });
    if (/\/tasks\/dl-1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', file: '/files/dl-1', name: 'clip.mp4', size: bytes.length }) });
    if (/\/tasks\/dl-[23]$/.test(url)) return route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: 'server_error', message: 'the server could not make that file' }) });
    if (/\/files\//.test(url)) return route.fulfill({ status: 200, contentType: 'video/mp4', body: bytes });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await boot();
  await p.waitForTimeout(800);
  const rows = () => p.evaluate(() => Array.from(document.querySelectorAll('#dlQ li')).map(li => (li.textContent || '').replace(/\s+/g, ' ').trim()));
  await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('dl'); });
  for (const u of ['https://vimeo.com/444444441', 'https://vimeo.com/444444442', 'https://vimeo.com/444444443']) {
    await p.locator('#dlUrl').fill(u);
    await p.locator('#dlInfoBtn').click();
    await p.waitForTimeout(1400);
    await p.locator('#dlQVideoBtn').click({ force: true });
    await p.waitForTimeout(600);
  }
  for (let i = 0; i < 10; i++) { await p.waitForTimeout(2000); const r = (await rows()).join(' '); if (!/Downloading|Waiting for a free slot|Waking/.test(r)) break; }
  const ended = await rows();
  console.log('ended ' + JSON.stringify(ended));
  assert.equal(ended.length, 3, 'the batch ends with three rows: ' + JSON.stringify(ended));
  assert.equal(ended.filter(t => /error|failed|could not|did not|Try again/i.test(t)).length, 2, 'two of them name a failure: ' + JSON.stringify(ended));

  // the store holds every row; a reload has to bring every one of them back, not only the one that finished
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(4000);
  await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('dl'); });
  await p.waitForTimeout(600);
  const after = await rows();
  console.log('after reload ' + JSON.stringify(after));
  assert.equal(after.length, 3, 'a reload brings back all three rows: ' + JSON.stringify(after));
  assert.equal(after.filter(t => /error|failed|could not|did not|Try again/i.test(t)).length, 2, 'both failures still name their reason: ' + JSON.stringify(after));
  assert.ok(after.some(t => /Save/i.test(t)), 'and the finished row still offers its Save: ' + JSON.stringify(after));
  console.log('PASS a reload brings back every row the queue held, failures with their reasons');
}).catch(error => { console.error(error.message ? error.message.split('\n')[0] : error); process.exitCode = 1; });
