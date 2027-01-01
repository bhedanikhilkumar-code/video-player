// GUARD-BUDGET: 120 s
// Round 17339 (w6): a key's answer is not swallowed by a note that fires on a timer.
//
// The Low-end offer fires on a 4 s timer on a phone with few cores and little memory, and takes the line for 12 s. On a
// first-visit profile, pressing Q with an empty queue showed nothing at all: measured at 390x844 with the offer up,
// #vpToast still read "This phone may run smoother in Low-end mode (lighter effects). Turn on" 1.2 s after the press, and
// "The queue is empty." appeared only once the offer had expired. The toast component already carries the rule that a note
// answering a press takes the line and the note it displaces is put back (rounds 9062 and 14338); this answer now carries
// the same flag the favourites chip and the finder set.
const assert = require('node:assert/strict');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  // a phone this offer is meant for: few cores, little memory
  await p.addInitScript(() => {
    try { Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 2, configurable: true }); } catch (e) {}
    try { Object.defineProperty(navigator, 'deviceMemory', { get: () => 2, configurable: true }); } catch (e) {}
  });
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
  });
  await boot();
  const said = () => p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  await p.waitForFunction(() => { const t = document.getElementById('vpToast'); return !!t && t.classList.contains('show') && /Low-end mode/.test(t.textContent || ''); }, null, { timeout: 20000 }).catch(() => {});
  const hint = await said();
  assert.match(hint, /Low-end mode/, 'the low-end offer is on the line for this measurement (' + JSON.stringify(hint) + ')');
  await p.keyboard.press('q');
  await p.waitForFunction(() => /The queue is empty\./.test(((document.getElementById('vpToast') || {}).textContent || '')), null, { timeout: 8000 }).catch(() => {});
  const after = await said();
  assert.match(after, /The queue is empty\./, 'the answer to the press takes the line while the offer is up (' + JSON.stringify(after) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS a key answer takes the line while the low-end offer is up');
});
