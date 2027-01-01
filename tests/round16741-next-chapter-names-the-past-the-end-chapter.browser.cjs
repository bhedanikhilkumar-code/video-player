// Round 16741 (w11): a chapter list can arrive from a longer copy of the same file. Round 12828 stopped Next from seeking
// to a chapter that starts past the end of this one, and the chip then said "This is the last chapter." beside a list
// that visibly carries more. Measured on the base with a twelve-second file whose list is 0:02 and 10:00: Next at 0:02
// said "This is the last chapter." while the 10:00 row sat right there in the list. After the fix the sentence names
// that case, and a list that really ends here keeps the old sentence.
// GUARD-BUDGET: 90 s
// Run: NODE_PATH=/workspace/vp-test-tools/node_modules node tests/round16741-next-chapter-names-the-past-the-end-chapter.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));

require('./round538-harness.cjs')(async ({ p }) => {
  const file = require('./round548-fixture.cjs')();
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
  const line = () => p.evaluate(() => (document.getElementById('lpSessionMsg').textContent || '').replace(/\s+/g, ' ').trim());
  const next = async (t) => {
    await p.evaluate((t) => { document.getElementById('lpVideo').currentTime = t; }, t);
    await p.waitForTimeout(400);
    await p.evaluate(() => document.getElementById('lpChNext').click());
    await p.waitForTimeout(700);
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

  // a list from a longer copy: the next chapter starts past the end of this file
  await seed([{ t: 2, n: 'Intro' }, { t: 600, n: 'Far' }]);
  const far = await next(2);
  assert.match(far, /last chapter in this file/, 'the chip says the next chapter is past this copy, not that the list ends - got ' + JSON.stringify(far));
  assert.match(far, /past its end/, 'and names where it is - got ' + JSON.stringify(far));

  // a list that really ends here keeps the plain sentence
  await seed([{ t: 2, n: 'Intro' }]);
  const here = await next(5);
  assert.match(here, /^This is the last chapter\.$/, 'a list that ends here still says so, in its own words - got ' + JSON.stringify(here));
  assert.doesNotMatch(here, /past its end/, 'and says nothing about a chapter past the end - got ' + JSON.stringify(here));
  console.log('round16741: the next chapter chip names the chapter past the end');
});
