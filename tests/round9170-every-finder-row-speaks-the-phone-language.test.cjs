// Round 9170: every row in the feature finder reads in the phone's language.
//
// 9169 fixed the nine settings rows that listed in English because their titles only existed in the
// selector-keyed label table, which T() never reads. Two more rows had the same fault - the caption size
// row and the own-subtitles switch, both added by this lane - so this is the whole table checked at once
// rather than the next one found by eye: every title the finder can show must come back translated.
//
// The check is T(title) !== title in each language, which is what the palette itself renders.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const start = src.indexOf('var FEATS = [');
const end = src.indexOf('\n    ];', start);
assert.ok(start > 0 && end > start, 'the finder table is in index.html');
const titles = Array.from(src.slice(start, end).matchAll(/^\s*\["([^"]+)"/gm), (m) => m[1]);
assert.ok(titles.length > 1000, 'the finder table was read (' + titles.length + ' titles)');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  for (const lang of ['hi', 'gu']) {
    await p.evaluate((l) => {
      const k = 'vp-prefs.v1';
      let prefs = {};
      try { prefs = JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { prefs = {}; }
      prefs.lang = l;
      localStorage.setItem(k, JSON.stringify(prefs));
    }, lang);
    await p.reload({ waitUntil: 'load' });
    await p.waitForTimeout(700);
    const english = await p.evaluate((ts) => ts.filter((t) => { let r = null; try { r = T(t); } catch (e) { r = null; } return !r || r === t; }), titles);
    assert.deepEqual(english, [], 'finder rows that still read English in ' + lang + ': ' + JSON.stringify(english));
  }

  assert.deepEqual(errors, []);
  console.log('PASS every finder row reads in Hindi and in Gujarati (' + titles.length + ' rows)');
}).catch((e) => { console.error(e); process.exitCode = 1; });
