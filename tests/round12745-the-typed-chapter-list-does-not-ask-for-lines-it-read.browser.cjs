// Run with: node tests/round12745-the-typed-chapter-list-does-not-ask-for-lines-it-read.browser.cjs
//
// Round 12745 (lane 11, the chapters). The typed chapter list answers with one line. Measured before the fix: pasting
// two well-formed times into a 12-second file said "No new times found - write lines like 1:23 Chorus." and then
// "2 skipped: past the end of the video." in the same breath - the times had been found and read, so the first
// sentence asked for the lines the person had just written. The hint is for lines that do not parse; when lines were
// read and dropped for a named reason, the answer says only that nothing was added.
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
  const paste = async (txt) => {
    await p.evaluate((t) => { document.getElementById('lpChPasteText').value = t; document.getElementById('lpChPasteAdd').click(); }, txt);
    await p.waitForTimeout(500);
    return p.evaluate(() => document.getElementById('lpChPasteMsg').textContent);
  };

  // Well-formed times that are past the end of this 12-second file.
  const past = await paste('1:00 A\n2:00 B');
  assert.match(past, /No new chapters were added\./, 'the answer says nothing was added: ' + past);
  assert.match(past, /2 skipped: past the end of the video\./, 'and it still names why: ' + past);
  assert.ok(!/write lines like 1:23 Chorus/.test(past), 'and it does not ask for the lines it just read: ' + past);

  // Lines that are not times at all still get the format hint.
  const junk = await paste('hello there');
  assert.match(junk, /write lines like 1:23 Chorus/, 'a line that is not a time still gets the hint: ' + junk);

  // A time inside the file is still added.
  const good = await paste('0:02 Intro');
  assert.match(good, /Added 1 chapter\./, 'a time inside the file is added: ' + good);

  assert.deepEqual(errors, []);
  console.log('round12745: the typed chapter list names why nothing was added instead of asking for lines it read');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
