// Run with: node tests/round12766-the-even-chapter-split-says-when-the-cap-stopped-it.browser.cjs
//
// Round 12766 (lane 11, the chapters). The Auto chapters chips say "Every 5 min" / "Every 10 min". Measured before the
// fix: on a two-hour file the split stopped at the 20-chapter cap - the last row was 1:35:00 and the last 85 minutes had
// no chapters - while the line said only "Chapters split every 5 min.", as if the whole file had been covered.
//
// The length the split reads is the player's own length reader, so the guard feeds it a length the way a longer file
// would, on a real 12-second file that is loaded and playing.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.locator('#lpFile').setInputFiles(require('./round548-fixture.cjs')());
  await p.waitForFunction(() => Number.isFinite(document.querySelector('#lpVideo').duration), null, { timeout: 20000 });
  await p.waitForTimeout(1200);

  const setLen = (secs) => p.evaluate((s) => { window.__vpFileLen8849 = function () { return s; }; }, secs);
  const split = async (label) => {
    await p.evaluate((label) => {
      const b = Array.from(document.querySelectorAll('#lpChAutoRow278 button')).find((x) => x.textContent === label);
      if (b) b.click();
    }, label);
    await p.waitForTimeout(700);
    const rows = await p.evaluate(() => Array.from(document.querySelectorAll('#lpChList .ch-go')).map((e) => e.textContent));
    const line = await p.evaluate(() => (document.getElementById('lpSessionMsg') || {}).textContent || '');
    return { rows, line };
  };

  // A two-hour file: the cap stops the split, so the line must say the rest has none.
  await setLen(7200);
  const long = await split('Every 5 min');
  assert.equal(long.rows.length, 20, 'twenty chapters, the cap: ' + long.rows.length);
  assert.match(long.rows[19], /^1:35:00/, 'the last one sits at 1:35:00: ' + long.rows[19]);
  assert.match(long.line, /Chapters split every 5 min\./, 'the line still names the step: ' + long.line);
  assert.match(long.line, /stopped at 20 chapters - the rest of the file has none/, 'and says the cap stopped it: ' + long.line);

  // A twenty-minute file fits under the cap: the line carries no cap clause.
  await setLen(1200);
  const short = await split('Every 5 min');
  assert.equal(short.rows.length, 4, 'four chapters for twenty minutes: ' + short.rows.length);
  assert.ok(!/stopped at 20 chapters/.test(short.line), 'and no cap clause on a file that fits: ' + short.line);

  // A file shorter than one chapter is still refused with its own line.
  await p.evaluate(() => { delete window.__vpFileLen8849; });
  const tiny = await split('Every 5 min');
  assert.match(tiny.line, /shorter than one chapter/, 'a 12-second file is refused with its own line: ' + tiny.line);
  assert.equal(tiny.rows.length, 4, 'and the chapters the file already had are left alone: ' + tiny.rows.length);

  assert.deepEqual(errors, []);
  console.log('round12766: the even split says when the 20-chapter cap stopped it short of the end');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
