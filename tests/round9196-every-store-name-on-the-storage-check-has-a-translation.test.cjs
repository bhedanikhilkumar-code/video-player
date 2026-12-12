// Round 9196: every name on the storage check card is translated.
//
// Round 9195 named the stores there and left those names in English, so a Hindi or Gujarati page read
// "Speed memory" beside "सेटिंग" - the card is translated through T(), so a name with no row in the
// translation table stays English while everything around it changes language.
//
// Two halves. The static half reads the names map and the translation table out of index.html and fails
// naming the value that has no row. The live half opens the card on a Hindi page and fails on any English
// word left in it, so a name that has a row but is never reached is caught too.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

function names() {
  const at = src.indexOf('var NAMES = { "vp-library.v1"');
  assert.ok(at > 0, 'the names map was found');
  const block = src.slice(at, src.indexOf('};', at));
  return [...block.matchAll(/"(vp-[A-Za-z0-9._-]+)"\s*:\s*"([^"]+)"/g)].map((m) => m[2]);
}

const values = names();
assert.ok(values.length > 50, 'the names map was read (' + values.length + ' names)');
const untranslated = values.filter((v) => src.indexOf('"' + v + '":') < 0).sort();
assert.deepEqual(untranslated, [], 'every name on the storage check has a translation row; missing: ' + untranslated.join(', '));

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
    v.lang = 'hi'; v.langPick360 = true; localStorage.setItem(k, JSON.stringify(v));
    ['vp-speedmem.v1', 'vp-lock288.v1', 'vp-dl-mp3', 'vp-keymap.v1', 'vp-zoom.v1']
      .forEach((x) => localStorage.setItem(x, JSON.stringify({ s: 'x'.repeat(300) })));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => { const b = document.getElementById('storChkBtn'); b.scrollIntoView(); b.click(); });
  await p.waitForTimeout(800);

  const text = await p.evaluate(() => document.getElementById('storChkPanel').textContent.replace(/\s+/g, ' ').trim());
  assert.ok(/सबसे बड़े हिस्से/.test(text), 'the card is in Hindi (' + text.slice(0, 60) + ')');
  // "KB", "MB" and "A-B" are units and a name a person reads literally; anything else Latin is a miss.
  const latin = (text.match(/[A-Za-z][A-Za-z' -]{2,}/g) || [])
    .map((s) => s.trim())
    .filter((s) => !/^(KB|MB|A-B|A-Z)$/.test(s));
  assert.deepEqual(latin, [], 'no English name is left on the card (' + latin.join(' | ') + ')');

  assert.deepEqual(errors, []);
  console.log('PASS every store name on the storage check is translated');
}).catch((e) => { console.error(e); process.exitCode = 1; });
