// Round 9202: every store the code reads or writes has a name on the storage check card.
//
// The card names the stores it lists and falls back to "Other data (vp-...)" for any it does not know, so a
// store the code uses but this list never learned shows a raw key on the one card that promises a name. That
// has been patched one store at a time for a year (rounds 6084-6087, 7654-7657, 8157, 9194, 9195). This test
// asks the question from the other side: list the storage keys the code touches and fail naming the ones with
// no name, so the next store is caught where it is written.
//
// The static half reads index.html. The live half seeds the five stores this round named and checks the card
// shows their names in Hindi instead of the raw keys.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

const at = src.indexOf('var NAMES = { "vp-library.v1"');
assert.ok(at > 0, 'the names map was found');
const names = new Map([...src.slice(at, src.indexOf('};', at))
  .matchAll(/"(vp-[A-Za-z0-9._-]+)"\s*:\s*"([^"]+)"/g)].map((m) => [m[1], m[2]]));

const touched = new Set();
for (const m of src.matchAll(/localStorage\.(?:getItem|setItem|removeItem)\(\s*["'](vp-[A-Za-z0-9._-]+)["']/g)) touched.add(m[1]);
assert.ok(touched.size > 20, 'the stores the code touches were read (' + touched.size + ')');

const unnamed = [...touched].filter((k) => !names.has(k)).sort();
assert.deepEqual(unnamed, [], 'every store the code touches has a name on the storage check: ' + unnamed.join(', '));

const SEED = [['vp-backup-last.v1', 'Last backup', 'पिछला बैकअप'],
  ['vp-chapters-embedded.v1', 'Chapters inside files', 'फ़ाइलों के अंदर के चैप्टर'],
  ['vp-goal-cheer.v1', 'Goal celebration', 'लक्ष्य का जश्न'],
  ['vp-remind517.v1', 'Reminder report', 'रिमाइंडर रिपोर्ट'],
  ['vp-sleep-clock.v1', 'Sleep timer', 'स्लीप टाइमर']];

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate((seed) => {
    const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
    v.lang = 'hi'; v.langPick360 = true; localStorage.setItem(k, JSON.stringify(v));
    seed.forEach(([key], i) => localStorage.setItem(key, JSON.stringify({ s: 'x'.repeat(20000 - i * 1000) })));
  }, SEED);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => { const b = document.getElementById('storChkBtn'); b.scrollIntoView(); b.click(); });
  await p.waitForTimeout(800);

  const rows = await p.evaluate(() => [...document.querySelectorAll('#storChkPanel .bin-row')]
    .map((r) => r.querySelector('.bin-t').textContent.trim()));
  assert.equal(rows.length, SEED.length, 'the card listed the seeded stores (' + rows.join(' | ') + ')');
  const raw = rows.filter((r) => r.indexOf('(vp-') >= 0);
  assert.deepEqual(raw, [], 'no seeded store shows a raw key: ' + raw.join(' | '));
  SEED.forEach(([, english, hindi], i) => {
    assert.notEqual(rows[i], english, 'row ' + (i + 1) + ' is translated, not the English name (' + rows[i] + ')');
    assert.equal(rows[i], hindi, 'row ' + (i + 1) + ' reads its Hindi name (' + rows[i] + ')');
  });

  assert.deepEqual(errors, []);
  console.log('PASS every store the code touches has a name on the storage check');
}).catch((e) => { console.error(e); process.exitCode = 1; });
