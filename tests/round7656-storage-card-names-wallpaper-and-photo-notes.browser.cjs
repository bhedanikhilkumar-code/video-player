// Run: node tests/round7656-storage-card-names-wallpaper-and-photo-notes.browser.cjs
// Round 7656: the two biggest things a person can keep on this device - the photo they chose as the page
// backdrop (round 303) and the photo notes on videos - had no name in the Storage check, so they sat at the
// very top of its biggest-items list as "Other data (vp-wallpaper.v1)" and "Other data (vp-vphotos.v1)".
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const b64 = 'A'.repeat(160000);
    localStorage.setItem('vp-wallpaper.v1', 'data:image/jpeg;base64,' + b64);
    const shots = {};
    for (let i = 0; i < 3; i++) shots['vid' + String(i).padStart(8, '0')] = { d: 'data:image/png;base64,' + 'B'.repeat(20000), s: 12 };
    localStorage.setItem('vp-vphotos.v1', JSON.stringify(shots));
  });
  await boot();
  await p.evaluate(() => { const b = document.getElementById('storChkBtn'); if (b) b.click(); });
  await p.waitForTimeout(400);
  const card = await p.evaluate(() => (document.getElementById('storChkPanel') || {}).textContent || '');
  for (const k of ['vp-wallpaper.v1', 'vp-vphotos.v1']) assert.ok(!card.includes('(' + k + ')'), k + ' shows as a raw key; the card showed ' + JSON.stringify(card.slice(0, 300)));
  for (const n of ['My wallpaper', 'Photo notes']) assert.ok(card.includes(n), n + ' is named in the biggest items list; the card showed ' + JSON.stringify(card.slice(0, 300)));
  for (const [lang, re_] of [['hi', /[\u0900-\u097F]/], ['gu', /[\u0A80-\u0AFF]/]]) {
    await p.click('#langBtn');
    await p.waitForFunction(() => document.getElementById('langBtn').getAttribute('aria-busy') === 'false', null, { timeout: 60000 });
    assert.equal(await p.evaluate(() => document.documentElement.lang), lang);
    for (const n of ['My wallpaper', 'Photo notes']) {
      const t = await p.evaluate(x => window.T(x), n);
      assert.notEqual(t, n, n + ' is translated in ' + lang);
      assert.match(t, re_, n + ' is in ' + lang + ': ' + t);
    }
  }
  assert.deepEqual(errors, []);
  console.log('PASS the storage check names the wallpaper and the photo notes');
}).catch(e => { console.error(e); process.exitCode = 1; });
