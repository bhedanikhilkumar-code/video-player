// GUARD-BUDGET: 120 s - one boot: a mixed batch, then "Clear finished and failed", then what the queue's live region says.
// Round 16926 (downloader): clearing the queue's ended rows stops the live region describing rows that are gone.
const assert = require('node:assert/strict');

require(__dirname + '/round538-harness.cjs')(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  const INFO = { status: 'done', result: { title: 'Clip', duration: 30, uploader: 'x', site: 'Fixture', formats: [{ id: 'best', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, fps: 30, tbr: 900, size: 4000000, note: '720p', protocol: 'https' }], subtitles: {} } };
  const bytes = Buffer.from('M');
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
    if (/\/tasks\/dl-/.test(url)) return route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: 'server_error', message: 'the server could not make that file' }) });
    if (/\/files\//.test(url)) return route.fulfill({ status: 200, contentType: 'video/mp4', body: bytes });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await boot();
  await p.waitForTimeout(800);
  const rows = () => p.evaluate(() => Array.from(document.querySelectorAll('#dlQ li')).map(li => (li.textContent || '').replace(/\s+/g, ' ').trim()));
  const sr = () => p.evaluate(() => { const e = document.getElementById('dlQSr'); return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : ''; });
  await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('dl'); });
  for (const u of ['https://vimeo.com/151515151', 'https://vimeo.com/151515152']) {
    await p.locator('#dlUrl').fill(u);
    await p.locator('#dlInfoBtn').click();
    await p.waitForTimeout(1400);
    await p.locator('#dlQVideoBtn').click({ force: true });
    await p.waitForTimeout(500);
  }
  let ended = [];
  for (let i = 0; i < 20; i++) {
    await p.waitForTimeout(2000);
    ended = await rows();
    if (ended.length === 2 && ended.every(t => /Save|Retry/.test(t))) break;
  }
  console.log('ended rows=' + JSON.stringify(ended) + ' sr=' + JSON.stringify(await sr()));
  assert.equal(ended.length, 2, 'the batch ends with two rows: ' + JSON.stringify(ended));
  assert.ok(ended.every(t => /Save|Retry/.test(t)), 'both rows have ended, one finished and one failed: ' + JSON.stringify(ended));
  const srBefore = await sr();
  assert.ok(/fail|error|could not|did not/i.test(srBefore), 'the live region speaks the failure before the clear: ' + JSON.stringify(srBefore));
  await p.evaluate(() => { const b = document.getElementById('dlQClearFin'); if (b) b.click(); });
  await p.waitForTimeout(1500);
  const after = await sr();
  const rowsAfter = await rows();
  console.log('after clear rows=' + JSON.stringify(rowsAfter) + ' sr=' + JSON.stringify(after));
  assert.equal(rowsAfter.length, 0, 'the clear takes the ended rows: ' + JSON.stringify(rowsAfter));
  assert.equal(/Tap the Retry failed button|download failed/i.test(after), false, 'the live region stops describing the rows the clear removed: ' + JSON.stringify(after));
  assert.ok(/Cleared/i.test(after), 'the live region says what the clear did: ' + JSON.stringify(after));
  console.log('PASS the queue stops describing rows it has cleared');
}).catch(error => { console.error(error.message ? error.message.split('\n')[0] : error); process.exitCode = 1; });
