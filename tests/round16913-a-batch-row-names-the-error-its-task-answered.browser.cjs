// GUARD-BUDGET: 120 s - one boot: a batch whose first row finishes and whose second task answers an error.
// Round 16913 (downloader): a row whose task answered an error names it, even when another row in the batch finished first.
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
  await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('dl'); });
  for (const u of ['https://vimeo.com/141414141', 'https://vimeo.com/141414142']) {
    await p.locator('#dlUrl').fill(u);
    await p.locator('#dlInfoBtn').click();
    await p.waitForTimeout(1400);
    await p.locator('#dlQVideoBtn').click({ force: true });
    await p.waitForTimeout(500);
  }
  let second = '', waking = '';
  for (let i = 0; i < 14; i++) {
    await p.waitForTimeout(2000);
    const rs = await rows();
    second = rs[1] || '';
    if (/error|failed|could not|did not|Try again/i.test(second)) break;
    if (/Waking up the free server/i.test(second)) waking = second;
  }
  console.log('rows=' + JSON.stringify(await rows()) + ' waking=' + JSON.stringify(waking));
  assert.equal(/Waking up the free server/i.test(second), false, 'the second row does not promise a waking server over a task that answered an error: ' + JSON.stringify(second));
  assert.ok(/error|failed|could not|did not|Try again/i.test(second), 'the second row names the error it was given: ' + JSON.stringify(second));
  console.log('PASS a row in a batch names the error its task answered, after another row finished');
}).catch(error => { console.error(error.message ? error.message.split('\n')[0] : error); process.exitCode = 1; });
