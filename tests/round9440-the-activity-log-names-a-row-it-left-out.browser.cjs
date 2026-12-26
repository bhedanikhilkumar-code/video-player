// Round 9440: the activity log's own validation drops rows it cannot read, and the card drew the rest as if that were all of
// it. The rows stay in the store, so the honest word is "left out", not "dropped".
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const bad = () => p.evaluate(() => { const e = document.getElementById('alBad9440'); return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : '(none)'; });
  const open = () => p.evaluate(() => { const d = document.getElementById('activityCard'); if (d) { d.open = true; d.dispatchEvent(new Event('toggle')); } });
  const rows = () => p.evaluate(() => document.querySelectorAll('#alList li').length);
  const stored = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-activity.v1') || '[]') || []).length);
  const seed = (rowsIn, lang) => p.evaluate(({ r, l }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l || 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [], qcur: null }));
    localStorage.setItem('vp-activity.v1', JSON.stringify(r));
  }, { r: rowsIn, l: lang });
  const boot2 = async () => { await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(800); };
  const good = (i) => ({ t: Date.now() - (i + 1) * 60000, l: 'queue', k: 'a', x: ['Video ' + i], n: 1 });
  await boot();
  // one row the log cannot read beside two it can
  await seed([good(0), { nope: true }, good(1)]);
  await boot2();
  await open();
  await p.waitForTimeout(300);
  assert.equal(await rows(), 2, 'the two readable rows are drawn');
  assert.equal(await bad(), '1 entry in this log could not be read and was left out.', 'and the third is named: ' + JSON.stringify(await bad()));
  assert.equal(await stored(), 3, 'the row is left in the store, not dropped from it');
  // two unreadable read as two
  await seed([good(0), { nope: true }, { t: 'soon', l: 'queue', k: 'a', x: ['x'] }]);
  await boot2();
  await open();
  await p.waitForTimeout(300);
  assert.equal(await bad(), '2 entries in this log could not be read and were left out.', 'two read as two: ' + JSON.stringify(await bad()));
  // a log it can read fully says nothing
  await seed([good(0), good(1), good(2)]);
  await boot2();
  await open();
  await p.waitForTimeout(300);
  assert.equal(await bad(), '', 'a fully readable log says nothing: ' + JSON.stringify(await bad()));
  assert.equal(await rows(), 3, 'and draws all three');
  // translated
  for (const lang of ['hi', 'gu']) {
    await seed([good(0), { nope: true }], lang);
    await boot2();
    await open();
    await p.waitForTimeout(300);
    const t = await bad();
    assert.ok(t && !/could not be read and was left out/.test(t), lang + ': the line is translated: ' + JSON.stringify(t));
  }
  console.log('PASS the activity log names a row it left out');
}).catch(e => { console.error(e); process.exitCode = 1; });
