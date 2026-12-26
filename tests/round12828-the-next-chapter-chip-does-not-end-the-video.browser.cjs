// Run with: node tests/round12828-the-next-chapter-chip-does-not-end-the-video.browser.cjs
//
// Round 12828 (lane 11, the chapters). The Next chapter chip goes to the next chapter. Measured before the fix: a chapter
// list that arrived from a longer copy of the same file - a 12-second file with chapters at 0:02 and 10:00 - took Next to
// the 10:00 chapter's time, the player clamped the seek to the end, and the line that named where it went ("Next chapter
// 10:00") was overwritten a moment later by "Finished - press play to watch again." So Next chapter ended the video and
// nothing said why. The row's own jump has named the real outcome since round 8154.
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
  const state = () => p.evaluate(() => ({
    at: Math.round(document.getElementById('lpVideo').currentTime * 100) / 100,
    line: document.getElementById('lpSessionMsg').textContent,
  }));
  const at = async (t) => { await p.evaluate((t) => { document.getElementById('lpVideo').currentTime = t; }, t); await p.waitForTimeout(400); };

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

  // A chapter past the end is not the next stop inside the file.
  await seed([{ t: 2, n: 'Intro' }, { t: 600, n: 'Far' }]);
  await at(2);
  await p.evaluate(() => document.getElementById('lpChNext').click());
  await p.waitForTimeout(700);
  const far = await state();
  assert.ok(far.at < 3, 'Next did not run the playhead to the end of the file: ' + JSON.stringify(far));
  assert.match(far.line, /last chapter/, 'and it says there is no chapter after this one: ' + far.line);
  assert.ok(!/Next chapter 10:00/.test(far.line), 'it does not claim a jump to a chapter that is not in this file: ' + far.line);

  // The row's own jump still reaches the end and names why.
  const jumped = await p.evaluate(() => {
    const rows = document.querySelectorAll('#lpChList li');
    const far = rows[rows.length - 1];
    const b = far && far.querySelector('.ch-go');
    if (!b) return false;
    b.click();
    return true;
  });
  assert.ok(jumped, 'the chapter past the end still has its jump');
  await p.waitForTimeout(300);
  const rowJump = await p.evaluate(() => ({
    at: Math.round(document.getElementById('lpVideo').currentTime * 100) / 100,
    toast: (document.getElementById('vpToast') || {}).textContent || '',
  }));
  assert.ok(rowJump.at > 11, 'the row jump still takes a chapter past the end to the end of the file: ' + JSON.stringify(rowJump));
  assert.match(rowJump.toast, /past the end of this file/, 'and says why: ' + JSON.stringify(rowJump));

  // Two chapters inside the file: Next still goes to the next one.
  await seed([{ t: 2, n: 'A' }, { t: 8, n: 'B' }]);
  await at(2);
  await p.evaluate(() => document.getElementById('lpChNext').click());
  await p.waitForTimeout(700);
  const near = await state();
  assert.ok(near.at >= 7.9 && near.at < 10, 'Next goes to the next chapter inside the file: ' + JSON.stringify(near));
  assert.match(near.line, /Next chapter 0:08/, 'and names it: ' + near.line);

  assert.deepEqual(errors, []);
  console.log('round12828: the next chapter chip does not end the video on a chapter past the end');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
