// Run: node tests/round7668-storage-card-says-what-it-hides.browser.cjs
// Round 7668: the Storage check lists the five biggest stores and said nothing about the rest, so a device holding
// eight stores looked like a device holding five. It now says how many more kinds of saved data are not shown.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const keys = ['vp-rate.v1', 'vp-chans.v1', 'vp-chanvol.v1', 'vp-media-shelf346.v1', 'vp-tnotes306.v1', 'vp-tags.v1', 'vp-notes.v1', 'vp-lyrics.v1'];
    keys.forEach((k, i) => {
      const pad = 'x'.repeat(2000 * (keys.length - i));
      localStorage.setItem(k, JSON.stringify({ pad }));
    });
  });
  await boot();
  await p.evaluate(() => { const b = document.getElementById('storChkBtn'); if (b) b.click(); });
  await p.waitForTimeout(400);
  const res = await p.evaluate(() => {
    let n = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('vp-') === 0) n++; }
    return { keys: n, card: (document.getElementById('storChkPanel') || {}).textContent || '' };
  });
  assert.ok(res.keys > 5, 'the profile holds more than five stores: ' + res.keys);
  const shown = Number((res.card.match(/Show (\d+) more kinds of saved data/) || [])[1]);
  assert.equal(shown, res.keys - 5, 'the card names how many kinds it is not showing (' + (res.keys - 5) + ' of ' + res.keys + '); it said ' + JSON.stringify(res.card.slice(0, 400)));
  assert.ok(!/and 0 more/.test(res.card), 'and never says zero more');
  for (const [lang, re_] of [['hi', /[\u0900-\u097F]/], ['gu', /[\u0A80-\u0AFF]/]]) {
    await p.click('#langBtn');
    await p.waitForFunction(() => document.getElementById('langBtn').getAttribute('aria-busy') === 'false', null, { timeout: 60000 });
    assert.equal(await p.evaluate(() => document.documentElement.lang), lang);
    const t = await p.evaluate(() => window.T('Show {n} more kinds of saved data'));
    assert.match(t, re_, 'the sentence a ' + lang + ' reader sees: ' + JSON.stringify(t));
    assert.ok(/\{n\}/.test(t), 'and it still takes the count in ' + lang + ': ' + JSON.stringify(t));
  }
  assert.deepEqual(errors, []);
  console.log('PASS the storage check says how many kinds of saved data it is not showing');
}).catch(e => { console.error(e); process.exitCode = 1; });
