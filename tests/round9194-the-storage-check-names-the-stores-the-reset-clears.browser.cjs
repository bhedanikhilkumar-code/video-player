// Round 9194: the storage check names the three stores round 9193 made visible to the reset.
//
// Round 9193 added the screen-lock store, the playlist resume memory and the landing choice to the reset
// and to the backup. The storage check card keeps its own names map, and it had no entry for any of the
// three - so it fell back to "Other data (vp-lock288.v1)", which is the one place that card shows a raw
// key to a person.
//
// The pin seeds the three stores, opens the card and reads its rows, so it fails on the fallback name and
// not on the store being absent.
const assert = require('node:assert/strict');

const NAMED = { 'vp-lock288.v1': 'Screen lock', 'vp-plresume.v1': 'Playlist resume', 'vp-land-auto.v1': 'Landing choice' };

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate((keys) => {
    keys.forEach((k) => localStorage.setItem(k, JSON.stringify({ seeded: 'x'.repeat(400) })));
  }, Object.keys(NAMED));
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  await p.evaluate(() => { const b = document.getElementById('storChkBtn'); b.scrollIntoView(); b.click(); });
  await p.waitForTimeout(800);

  const text = await p.evaluate(() => {
    const panel = document.getElementById('storChkPanel');
    return panel ? panel.textContent.replace(/\s+/g, ' ').trim() : '';
  });
  assert.ok(text.length > 0, 'the storage check painted its panel');
  assert.ok(/Biggest items/.test(text), 'and listed the biggest items (' + text.slice(0, 80) + ')');

  Object.keys(NAMED).forEach((key) => {
    assert.ok(text.indexOf(NAMED[key]) >= 0, 'the check names ' + key + ' "' + NAMED[key] + '" (' + text.slice(0, 160) + ')');
    assert.ok(text.indexOf(key) < 0, 'and never shows ' + key + ' as a raw key');
  });

  assert.deepEqual(errors, []);
  console.log('PASS the storage check names the stores the reset clears');
}).catch((e) => { console.error(e); process.exitCode = 1; });
