// Round 9210: every speed the buttons set survives a reload.
//
// The row of speed chips runs from 0.25x to 4x, and the local player's saved rate was read back through a
// range of 0.0625 to 3 - so every rate above 3 that a person picked (the 3.1x to 4x buttons, and 4x itself) was
// saved and then thrown away on the next load, and the file came back at normal speed. The writer and the
// loader disagreed, which is the class round 8215 named: a value the app itself stores and then rejects.
//
// The static half reads every rate the speed chips pass to the shared setter and the bounds the loader accepts,
// and fails naming the rates that fall outside. The live half sets the fastest chip, reloads, and opens the same
// file again to read the rate it actually starts at.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

const written = [...new Set([...src.matchAll(/__vpSetRate3364\((\d+(?:\.\d+)?)\)/g)].map((m) => Number(m[1])))].sort((a, b) => a - b);
assert.ok(written.length > 20, 'the rates the chips set were read (' + written.length + ')');

const bounds = src.match(/sv\.rate\s*>=\s*([\d.]+)\s*&&\s*sv\.rate\s*<=\s*([\d.]+)/);
assert.ok(bounds, 'the range the saved rate is read back through was found');
const low = Number(bounds[1]), high = Number(bounds[2]);

const rejected = written.filter((r) => r < low || r > high);
assert.deepEqual(rejected, [], 'every speed the buttons set is inside the range the saved rate is read back through; outside: ' + rejected.map((r) => r + 'x').join(', ') + ' (range ' + low + ' to ' + high + ')');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
    v.lang = 'en'; v.langPick360 = true; localStorage.setItem(k, JSON.stringify(v));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const file = path.join(__dirname, 'round9192-dark-frame.mp4');
  const open = async () => {
    await p.setInputFiles('#lpFile', file);
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.src && !v.hidden; }, null, { timeout: 30000 });
    await p.waitForTimeout(900);
  };
  const rate = () => p.evaluate(() => document.getElementById('lpVideo').playbackRate);

  await open();
  await p.evaluate(() => document.getElementById('lpSpd4Btn').click());
  await p.waitForTimeout(300);
  assert.equal(await rate(), 4, 'the 4x chip plays the file at 4');
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-lp.v1') || 'null'));
  assert.equal(saved && saved.rate, 4, 'and 4 is what the player saved (' + JSON.stringify(saved && saved.rate) + ')');

  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await open();
  assert.equal(await rate(), 4, 'the next load starts the file at the speed that was saved, not at 1');

  assert.deepEqual(errors, []);
  console.log('PASS every speed the buttons set survives a reload');
}).catch((e) => { console.error(e); process.exitCode = 1; });
