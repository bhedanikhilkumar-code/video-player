// GUARD-BUDGET: 120 s
// Round 17412 (w6): N reaches the Next button while nothing is open.
//
// The player's key handler returns early when nothing is open (`!lpActive319 && (!iframe || controls.hidden)`), so N was a
// dead key before a video starts. Measured at 390x844 with nothing playing and an empty queue: pressing N did nothing at
// all - no line anywhere - while the Next button beside it answers "The queue is empty." N is the key that clicks Next, so
// it clicks it there too now, and what it does with a queue of rows is what the button does.
const assert = require('node:assert/strict');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
  });
  await boot();
  await p.keyboard.press('n');
  await p.waitForFunction(() => /The queue is empty\./.test(((document.getElementById('libError') || {}).textContent || '') + ((document.getElementById('libSayNear') || {}).textContent || '')), null, { timeout: 8000 }).catch(() => {});
  const said = await p.evaluate(() => ({
    libError: ((document.getElementById('libError') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    near: ((document.getElementById('libSayNear') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
  }));
  assert.match(said.libError + ' ' + said.near, /The queue is empty\./, 'N answers while nothing is open, with the line the Next button uses (' + JSON.stringify(said) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS N answers while nothing is open, with the Next button\'s own line');
});
