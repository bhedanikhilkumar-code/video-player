// GUARD-BUDGET: 120 s
// Round 17366 (w6): E's answer is not swallowed by a note that fires on a timer.
//
// The Low-end offer takes the line for 12 s on a first-visit phone profile. Measured at 390x844 with the offer up: E with
// nothing playing showed nothing at all - "Play a video first, then add it to the queue." was never on the line, and the
// press read as silence. The toast component already lets a note that answers a press take the line (round 9062); Q got
// that flag in round 17348, and E's two dead ends have it now.
const assert = require('node:assert/strict');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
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
  await p.keyboard.press('e');
  await p.waitForFunction(() => /Play a video first/.test(((document.getElementById('vpToast') || {}).textContent || '')), null, { timeout: 8000 }).catch(() => {});
  const after = await said();
  assert.match(after, /Play a video first, then add it to the queue\./, 'E answers the press while the offer is up (' + JSON.stringify(after) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS E answers the press while the low-end offer is up');
});
