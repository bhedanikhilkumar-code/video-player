// Run with: node tests/round12777-a-chapter-past-the-end-is-not-too-short-to-loop.browser.cjs
//
// Round 12777 (lane 11, the chapters). The loop chip on a chapter row says nothing on screen, but it answers in the card's
// status line. Measured before the fix: a chapter at 10:00 in a 12-second file - the shape a chapter list from a longer
// copy of the same video arrives in - answered "This chapter is too short to loop." The chapter is not short; it starts
// past the end of the file, so there is nothing after it to loop.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const file = require('./round548-fixture.cjs')(); // written once: the file's key carries its size and modified time
  const line = () => p.evaluate(() => { const e = document.getElementById('lpSessionMsg'); return e ? e.textContent : ''; });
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
  const loopChip = async (index) => {
    const clicked = await p.evaluate((index) => {
      const lis = document.querySelectorAll('#lpChList li');
      const li = lis[index];
      const b = li && li.querySelector('.chip.ch-mini');
      if (!b) return false;
      b.click();
      return true;
    }, index);
    await p.waitForTimeout(600);
    return clicked;
  };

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

  // A chapter past the end: the loop chip names the real reason.
  await seed([{ t: 2, n: 'Intro' }, { t: 600, n: 'Far' }]);
  assert.ok(await loopChip(1), 'the far chapter has a loop chip');
  const pastLine = await line();
  assert.match(pastLine, /past the end of the file/, 'the loop chip says the chapter is past the end: ' + pastLine);
  assert.ok(!/too short to loop/.test(pastLine), 'and does not call it too short: ' + pastLine);

  // Two chapters inside the file: the loop still starts on the chapter and runs to the next one.
  await seed([{ t: 2, n: 'A' }, { t: 8, n: 'B' }]);
  assert.ok(await loopChip(0), 'the first chapter has a loop chip');
  const loopLine = await line();
  assert.match(loopLine, /Looping chapter 0:02 - 0:08/, 'a chapter inside the file loops to the next chapter: ' + loopLine);

  assert.deepEqual(errors, []);
  console.log('round12777: a chapter past the end of the file says so instead of being called too short');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
