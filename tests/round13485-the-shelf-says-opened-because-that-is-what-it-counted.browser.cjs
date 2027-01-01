// GUARD-BUDGET: 45 s - it opens one file twice without playing it.
// Round NUM (lane 13): the shelf's number counts opens, so it says opened.
const assert = require('node:assert/strict');
const fs = require('node:fs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const bytes = fs.readFileSync(__dirname + '/round9218-thirty-seconds.mp4');
  const load = async () => {
    await p.locator('#lpFile').setInputFiles({ name: 'never-played.mp4', mimeType: 'video/mp4', buffer: bytes });
    await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
    await p.waitForTimeout(900);
    return p.evaluate(() => ({ paused: lpVideo.paused, t: lpVideo.currentTime }));
  };
  const shelf = async () => p.evaluate(() => {
    const b = document.getElementById('lpRecs505');
    return b ? b.textContent.replace(/\s+/g, ' ').trim() : '';
  });
  const first = await load();
  assert.equal(first.paused, true, 'the file was opened and never played, so it is paused, saw ' + JSON.stringify(first));
  await load();
  await p.waitForTimeout(700);
  const text = await shelf();
  const count = await p.evaluate(() => { const m = JSON.parse(localStorage.getItem('vp-lphist.v1') || '{}'); const k = Object.keys(m).filter((x) => m[x] && m[x].n === 'never-played.mp4'); return k.length ? m[k[0]].p : -1; });
  assert.equal(count, 2, 'the row counted two opens, saw ' + count);
  assert.ok(text.indexOf('Opened 2 times') >= 0, 'and it says the file was opened twice, because nothing was played, saw: ' + text.slice(0, 260));
  assert.equal(text.indexOf('Played 2 times'), -1, 'and it does not claim it was played, saw: ' + text.slice(0, 260));
  assert.ok(text.indexOf('Opened once') === -1, 'and the row is not still reading one open, saw: ' + text.slice(0, 260));
  console.log('PASS NUM: the shelf says opened twice for a file opened twice and never played');
  process.exit(0);
}).catch((e) => { console.error('FAIL NUM: ' + e.message); process.exit(1); });
