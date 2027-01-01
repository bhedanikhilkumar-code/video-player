// Run with: node tests/round12819-a-chapter-past-the-end-is-not-marked-on-the-seek-bar.browser.cjs
//
// Round 12819 (lane 11, the chapters). The seek bar marks where each chapter starts. Measured before the fix: a chapter
// list that arrived from a longer copy of the same file - a 12-second file with chapters at 0:02 and 10:00 - drew two
// marks, and the second was clamped to the far right. That mark says a chapter starts at the end of this file, where none
// does: the chapter it stands for begins eight minutes past the end, and the app already says so in the row (round 12777).
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const file = require('./round548-fixture.cjs')(); // written once: the file's key carries its size and modified time
  const open = async () => {
    await p.locator('#lpFile').setInputFiles(file);
    await p.waitForFunction(() => Number.isFinite(document.querySelector('#lpVideo').duration), null, { timeout: 20000 });
    await p.waitForTimeout(1200);
  };
  const seed = async (chapters) => {
    await p.evaluate((chapters) => {
      const key = Object.keys(JSON.parse(localStorage.getItem('vp-chapters.v1') || '{}'))[0];
      const store = {}; store[key] = chapters;
      localStorage.setItem('vp-chapters.v1', JSON.stringify(store));
    }, chapters);
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await open();
  };
  const ticks = () => p.evaluate(() => Array.from(document.querySelectorAll('#lpSeekBar .ch-tick'))
    .map((t) => Math.round(parseFloat(t.style.left) * 100) / 100));

  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await open();
  // one real chapter first, so the store carries this file's own key
  await p.evaluate(() => { document.getElementById('lpChPasteText').value = '0:02 Intro'; document.getElementById('lpChPasteAdd').click(); });
  await p.waitForTimeout(600);

  // A chapter past the end: the bar does not mark a start that is not in this file.
  await seed([{ t: 2, n: 'Intro' }, { t: 600, n: 'Far' }]);
  const farTicks = await ticks();
  assert.equal(farTicks.length, 1, 'only the chapter that starts inside the file is marked: ' + JSON.stringify(farTicks));
  assert.ok(Math.abs(farTicks[0] - 16.67) < 0.1, 'and its mark sits where it starts: ' + farTicks[0]);
  const rows = await p.evaluate(() => Array.from(document.querySelectorAll('#lpChList li')).map((li) => li.textContent.trim()));
  assert.ok(rows.some((r) => /10:00/.test(r)), 'the chapter past the end is still in the list: ' + JSON.stringify(rows));

  // Two chapters inside the file keep both marks, where their chapters start.
  await seed([{ t: 2, n: 'A' }, { t: 8, n: 'B' }]);
  const inside = await ticks();
  assert.equal(inside.length, 2, 'two chapters inside the file keep two marks: ' + JSON.stringify(inside));
  assert.ok(Math.abs(inside[0] - 16.67) < 0.1 && Math.abs(inside[1] - 66.67) < 0.1, 'both sit where their chapters start: ' + JSON.stringify(inside));

  assert.deepEqual(errors, []);
  console.log('round12819: a chapter past the end of the file is not marked on the seek bar');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
