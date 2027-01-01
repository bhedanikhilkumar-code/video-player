// Round 17397 (lane w30): the download card shows the percentage the server reports, as a percentage.
//
// The server answers progress as an integer percent (server/app.py: while running `min(90, int(downloaded*90/total))`,
// on done `100`), and the card prints it with a "%" after it. So an answer of 50 must read 50%, not 0.5% or 5000% -
// the number beside the bar is the only place a person can see how far a download has got.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const BYTES = Buffer.concat([Buffer.from('RIFF0000WAVEfmt '), Buffer.alloc(2048, 3)]);

harness(async ({ p, boot }) => {
  let releaseDone = false;
  await p.route('**/*', async (route) => {
    const full = route.request().url();
    if (!full.includes('onrender.com')) return route.continue();
    const u = new URL(full).pathname;
    const body = (() => { try { return route.request().postData() || ''; } catch (e) { return ''; } })();
    if (u === '/tasks/i1') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, site: 'example.com', formats: [{ id: 'f1', ext: 'wav', height: 480, kind: 'video+audio' }] } }) });
    }
    if (u === '/tasks/d1') {
      if (!releaseDone) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'running', progress: 50 }) });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', name: 'row.wav', file: '/files/row.wav' }) });
    }
    if (u === '/tasks' && body.indexOf('"info"') >= 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
    if (u === '/tasks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd1' }) });
    if (u.indexOf('/files/') === 0) return route.fulfill({ status: 200, headers: { 'content-disposition': 'attachment; filename="row.wav"' }, contentType: 'application/octet-stream', body: BYTES });
    return route.fulfill({ status: 404, body: 'no' });
  });

  await boot();
  await p.waitForTimeout(1200);
  await p.evaluate(() => {
    const sec = document.getElementById('dl');
    if (sec && sec.classList.contains('sec-collapsed')) window.vpExpandSection('dl');
  });
  await p.locator('#dlUrl').fill('https://fixture.example/clip.wav');
  await p.locator('#dlInfoBtn').click();
  await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
  await p.waitForTimeout(300);
  await p.evaluate(() => document.getElementById('dlVideoBtn').click());

  let seen = null;
  for (let i = 0; i < 80; i += 1) {
    await p.waitForTimeout(250);
    seen = await p.evaluate(() => {
      const span = document.getElementById('dlPctW30');
      const st = document.getElementById('dlStatus');
      return { pct: span ? (span.textContent || '') : null, status: st ? (st.textContent || '') : '' };
    });
    if (seen.pct) break;
  }
  releaseDone = true;
  assert.ok(seen && seen.pct !== null, 'the card never showed a percentage while the server reported 50: ' + JSON.stringify(seen));
  assert.strictEqual(seen.pct, '50%',
    'the server said 50 and the card printed something else beside the bar: ' + JSON.stringify(seen));
  console.log('GREEN a-download-progress-shows-the-servers-percent', JSON.stringify(seen));
});
