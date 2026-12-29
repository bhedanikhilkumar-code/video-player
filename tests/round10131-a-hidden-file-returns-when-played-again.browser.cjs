// Round 10131: hiding a row on the Recommended shelf says "Hidden. It returns if you play it again." That is a promise about
// the future, made in one sentence, and it was measured before being pinned: the row went, the sentence was there, and
// playing the same file again put the row back with a fresh history entry. The guard holds the sentence to the behaviour so
// a later change to hideRow or to the history write cannot leave the words without the outcome.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-lphist.v1', JSON.stringify({ 'quiet548.wav': { p: 2, t: 1797473000, d: 12 } }));
  });
  await boot();
  await p.waitForTimeout(600);
  const rows = () => p.evaluate(() => Array.from(document.querySelectorAll('#lpRecsList505 .pl-name')).map(e => e.textContent));
  assert.deepEqual(await rows(), ['quiet548.wav'], 'the shelf suggests the file it knows');
  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('#lpRecsList505 button')).find(x => x.textContent.trim() === 'Hide'); if (b) b.click(); });
  await p.waitForTimeout(700);
  assert.deepEqual(await rows(), [], 'Hide takes the row off the shelf');
  const msg = await p.evaluate(() => (document.getElementById('lpRecsMsg505') || {}).textContent || '');
  assert.match(msg, /It returns if you play it again/, 'and says it comes back when played: ' + msg);
  assert.equal(await p.evaluate(() => localStorage.getItem('vp-lphist.v1')), '{}', 'the history entry is gone with the row');
  // play the same file again, which is what the sentence promises
  await p.locator('#lpFile').setInputFiles(require('./round548-fixture.cjs')());
  await p.waitForFunction(() => Number.isFinite(document.querySelector('#lpVideo').duration), null, { timeout: 20000 });
  await p.waitForTimeout(1200);
  assert.deepEqual(await rows(), ['quiet548.wav'], 'and it is back on the shelf once played');
  assert.match(await p.evaluate(() => localStorage.getItem('vp-lphist.v1') || ''), /quiet548\.wav/, 'with a fresh history entry');
  assert.deepEqual(errors, []);
  console.log('PASS a hidden file returns to the shelf when it is played again, as the sentence says');
}).catch(error => { console.error(error); process.exitCode = 1; });
