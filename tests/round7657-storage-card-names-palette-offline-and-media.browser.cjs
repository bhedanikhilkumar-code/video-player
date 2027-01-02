// Run: node tests/round7657-storage-card-names-palette-offline-and-media.browser.cjs
// Round 7657: the palette picks, the links saved while offline, where each media file was left and the
// collections built from those files had no name in the Storage check, so the biggest-items list called
// them "Other data (vp-...)".
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const pad = n => 'x'.repeat(n);
    const picks = []; for (let i = 0; i < 200; i++) picks.push('act:item' + i);
    localStorage.setItem('vp-pal-recent.v1', JSON.stringify(picks));
    localStorage.setItem('vp-offline-links.v1', JSON.stringify([{ id: 'qqq00000001', at: Date.now(), note: pad(10000) }]));
    const prog = []; for (let i = 0; i < 20; i++) prog.push({ url: 'https://www.youtube.com/watch?v=vid' + String(i).padStart(8, '0'), time: 40 + i, duration: 600 });
    localStorage.setItem('vp-media-progress347.v1', JSON.stringify(prog));
    const cols = []; for (let i = 0; i < 40; i++) cols.push({ n: 'Set ' + i, items: [{ url: 'https://www.youtube.com/watch?v=vid' + String(i).padStart(8, '0') }], note: pad(200) });
    localStorage.setItem('vp-media-collections349.v1', JSON.stringify(cols));
  });
  await boot();
  await p.evaluate(() => { const b = document.getElementById('storChkBtn'); if (b) b.click(); });
  await p.waitForTimeout(400);
  const card = await p.evaluate(() => (document.getElementById('storChkPanel') || {}).textContent || '');
  const keys = ['vp-pal-recent.v1', 'vp-offline-links.v1', 'vp-media-progress347.v1', 'vp-media-collections349.v1'];
  const names = ['Palette picks', 'Links saved while offline', 'Media positions', 'Media collections'];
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
  console.log('PASS the storage check names palette picks, offline links, media positions and collections');
}).catch(e => { console.error(e); process.exitCode = 1; });
