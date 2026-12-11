// Run: node tests/round7655-storage-card-names-ratings-channels-shelf.browser.cjs
// Round 7655: five stores a real library builds up - star ratings, the saved channel list, per-channel
// volumes, the media shelf and the timestamped notes - were backed up and restored but had no name in the
// Storage check, so the biggest-items list called them "Other data (vp-...)".
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const pad = n => 'x'.repeat(n);
    const ids = Array.from({ length: 90 }, (_, i) => 'id' + String(i).padStart(9, '0'));
    const rate = {}; ids.forEach((id, i) => { rate[id] = (i % 5) + 1; });
    localStorage.setItem('vp-rate.v1', JSON.stringify(rate) + pad(6000));
    localStorage.setItem('vp-chans.v1', JSON.stringify(ids.map((id, i) => ({ n: 'Channel ' + i, u: 'https://www.youtube.com/@c' + i }))).slice(0, -1) + pad(6000) + ']');
    const vols = Object.fromEntries(ids.map((id, i) => [id, 40 + (i % 50)]));
    vols.pad = pad(14000);
    localStorage.setItem('vp-chanvol.v1', JSON.stringify(vols));
    localStorage.setItem('vp-media-shelf346.v1', JSON.stringify(ids.map((id, i) => ({ id, t: 'Shelf item ' + i, k: 'audio' }))));
    const tnotes = Object.fromEntries(ids.map((id, i) => [id, [{ t: i * 5, x: 'note ' + i }]]));
    tnotes.pad = [{ t: 0, x: pad(12000) }];
    localStorage.setItem('vp-tnotes306.v1', JSON.stringify(tnotes));
  });
  await boot();
  await p.evaluate(() => { const b = document.getElementById('storChkBtn'); if (b) b.click(); });
  await p.waitForTimeout(400);
  const card = await p.evaluate(() => (document.getElementById('storChkPanel') || {}).textContent || '');
  const names = ['Star ratings', 'Channel list', 'Channel volumes', 'Media shelf', 'Timestamped notes'];
  const keys = ['vp-rate.v1', 'vp-chans.v1', 'vp-chanvol.v1', 'vp-media-shelf346.v1', 'vp-tnotes306.v1'];
  for (const k of keys) assert.ok(!card.includes('(' + k + ')'), k + ' shows as a raw key; the card showed ' + JSON.stringify(card.slice(0, 400)));
  for (const n of names) assert.ok(card.includes(n), n + ' is named in the biggest items list; the card showed ' + JSON.stringify(card.slice(0, 400)));
  for (const [lang, re_] of [['hi', /[\u0900-\u097F]/], ['gu', /[\u0A80-\u0AFF]/]]) {
    await p.click('#langBtn');
    await p.waitForFunction(() => document.getElementById('langBtn').getAttribute('aria-busy') === 'false', null, { timeout: 60000 });
    assert.equal(await p.evaluate(() => document.documentElement.lang), lang);
    for (const n of names) {
      const t = await p.evaluate(x => window.T(x), n);
      assert.notEqual(t, n, n + ' is translated in ' + lang);
      assert.match(t, re_, n + ' is in ' + lang + ': ' + t);
    }
  }
  assert.deepEqual(errors, []);
  console.log('PASS the storage check names ratings, channels, channel volumes, the media shelf and timestamped notes');
}).catch(e => { console.error(e); process.exitCode = 1; });
