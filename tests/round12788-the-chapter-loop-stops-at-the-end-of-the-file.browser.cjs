// Run with: node tests/round12788-the-chapter-loop-stops-at-the-end-of-the-file.browser.cjs
//
// Round 12788 (lane 11, the chapters). A chapter row's loop chip answers in the card's status line. Measured before the
// fix: with a chapter at 10:00 sitting in a 12-second file - the shape a chapter list from a longer copy of the same
// video arrives in - the first chapter's loop read "Looping chapter 0:02 - 10:00.", a range the file does not have, and
// the loop never came round because the playhead never reached 10:00.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const file = require('./round548-fixture.cjs')(); // written once: the file's chapter key carries its modified time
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
  const loopFirst = async () => {
    await p.evaluate(() => { const li = document.querySelectorAll('#lpChList li')[0]; const b = li && li.querySelector('.chip.ch-mini'); if (b) b.click(); });
    await p.waitForTimeout(600);
    return line();
  };

  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await open();
  await p.evaluate(() => { document.getElementById('lpChPasteText').value = '0:02 Intro'; document.getElementById('lpChPasteAdd').click(); });
  await p.waitForTimeout(600);

  // The next chapter sits past the end: the loop stops at the end of the file.
  await seed([{ t: 2, n: 'A' }, { t: 600, n: 'B' }]);
  const clamped = await loopFirst();
  assert.match(clamped, /Looping chapter 0:02 - 0:12/, 'the loop ends at the end of the 12-second file: ' + clamped);
  assert.ok(!/10:00/.test(clamped), 'and not at the chapter past the end: ' + clamped);

  // Two chapters inside the file: the loop still ends at the next chapter.
  await seed([{ t: 2, n: 'A' }, { t: 8, n: 'B' }]);
  const plain = await loopFirst();
  assert.match(plain, /Looping chapter 0:02 - 0:08/, 'a chapter inside the file still loops to the next one: ' + plain);

  assert.deepEqual(errors, []);
  console.log('round12788: the chapter loop stops at the end of the file, not at a chapter past it');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
