// Round 9196: every name on the storage check card is translated.
//
// Round 9195 named the stores there and left those names in English, so a Hindi or Gujarati page read
// "Speed memory" beside "सेटिंग" - the card is translated through T(), so a name with no row in the
// translation table stays English while everything around it changes language.
//
// Two halves. The static half reads the names map and the translation table out of index.html and fails
// naming the value that has no row. The live half opens the card on a Hindi page with the five rows seeded,
// and for each row asks the three questions a translated name can fail: is it still the English name, does it
// show a raw key, and does it hold Latin text outside a short declared list. The list is checked from both
// sides, so an entry nobody uses fails as well as a name that is missing one.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const found = require('./page-source.cjs').storeNames();
assert.ok(found, 'the names map was found');
const src = found.source;
const values = [...found.map.values()];
assert.ok(values.length > 50, 'the names map was read (' + values.length + ' names)');
// Round 14530 (w3-storage): five stores the reset clears: the table is filled two ways - an object literal row ("Name": [...]) and an assignment
// (TR_MSG["Name"] = [...]). Only the first was looked for, so two names that are translated read as missing and the
// guard named them on every run.
const translated = (v) => src.indexOf('"' + v + '":') >= 0 || src.indexOf('"' + v + '"] =') >= 0;
const untranslated = values.filter((v) => !translated(v)).sort();
assert.deepEqual(untranslated, [], 'every name on the storage check has a translation row; missing: ' + untranslated.join(', '));

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  // The five rows the card shows, and the store each one came from. The sizes are set here because the card
  // lists the biggest stores first: a row can only be checked against the store it is a row for, so the
  // seeding fixes which five rows appear instead of leaving that to whatever this device happens to hold.
  const SEED = [
    ['vp-abmem.v1', 'A-B loop memory', 20000],
    ['vp-sortaz5646.v1', 'A-Z sort', 18000],
    ['vp-dl-mp3', 'Download as MP3', 16000],
    ['vp-dl-mp3q', 'MP3 quality', 14000],
    ['vp-speedmem.v1', 'Speed memory', 12000],
  ];
  await p.evaluate((seed) => {
    const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
    v.lang = 'hi'; v.langPick360 = true; localStorage.setItem(k, JSON.stringify(v));
    seed.forEach(([key, , n]) => localStorage.setItem(key, JSON.stringify({ s: 'x'.repeat(n) })));
  }, SEED);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => { const b = document.getElementById('storChkBtn'); b.scrollIntoView(); b.click(); });
  await p.waitForTimeout(800);

  const panel = await p.evaluate(() => ({
    text: document.getElementById('storChkPanel').textContent.replace(/\s+/g, ' ').trim(),
    rows: [...document.querySelectorAll('#storChkPanel .bin-row')].map((r) => ({
      name: r.querySelector('.bin-t').textContent.trim(),
      size: r.lastElementChild.textContent.trim(),
    })),
  }));
  assert.ok(/सबसे बड़े हिस्से/.test(panel.text), 'the card is in Hindi (' + panel.text.slice(0, 60) + ')');
  assert.equal(panel.rows.length, SEED.length, 'the card listed the seeded stores, one row each');

  // Three ways a row can be wrong, each checked against the store that row is for so the failure names the
  // store rather than showing a pile of Latin letters. A name is not translated by being short, so the
  // question is never "how much Latin is left" but "is this the English name, a raw key, or a word we said
  // stays Latin".
  const LITERAL = new Map([
    ['A-B', 'the A-B loop keeps its letters in the translations'],
    ['A-Z', 'the A-Z order keeps its letters in the translations'],
    ['MP3', 'a format name, read as MP3 in both languages'],
  ]);
  const stillEnglish = [], rawKey = [], unlisted = [], seen = new Set();
  const tokensOf = (text) => (text.match(/[A-Za-z][A-Za-z0-9' -]*/g) || []).map((t) => t.trim());
  panel.rows.forEach((row, i) => {
    const [key, english] = SEED[i];
    if (row.name === english) stillEnglish.push(key + ' reads "' + english + '"');
    if (row.name.indexOf('(vp-') >= 0) rawKey.push(row.name);
    tokensOf(row.name).forEach((t) => { seen.add(t); if (!LITERAL.has(t)) unlisted.push(key + ' reads "' + t + '"'); });
  });
  assert.deepEqual(stillEnglish, [], 'no row still reads its English name: ' + stillEnglish.join(' | '));
  assert.deepEqual(rawKey, [], 'no row shows a raw key instead of a name: ' + rawKey.join(' | '));
  assert.deepEqual(unlisted, [], 'no Latin text outside the declared list is left in a name: ' + unlisted.join(' | '));

  // The list is only honest while each entry still appears: an entry nobody uses is an exemption a later
  // untranslated name could hide behind. The rows are seeded, so this does not depend on the device.
  const stale = [...LITERAL.keys()].filter((t) => !seen.has(t));
  assert.deepEqual(stale, [], 'every declared literal still appears in a name; stale entries: ' + stale.join(', '));

  assert.deepEqual(errors, []);
  console.log('PASS every store name on the storage check is translated');
}).catch((e) => { console.error(e); process.exitCode = 1; });
