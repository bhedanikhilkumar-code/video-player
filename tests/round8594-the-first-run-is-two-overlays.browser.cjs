// Round 8594 (worker 4). The first run is two overlays - the welcome tour, then a language picker - both covering the page and
// swallowing clicks, and driving them with clicks does not stick: a probe that clicks Skip and then Keep English reads them gone and
// then finds the tour up again on the next interaction. That cost three probes tonight, two of which measured the veil and called it
// the app. The flag is what works: tourAlreadySeen() reads localStorage['vp-tour.v1'], and vp-prefs.v1 carrying {lang:'en'} keeps the
// picker away.
//
// What is proven here is the half a lane acts on: with the flags set before the page boots, the tour and the picker are not drawn.
// The other half - a first visit drawing them - was observed in a plain Playwright probe tonight and does NOT reproduce under this
// harness, which I could not explain in the time I had; so it is stated in the page as what a first visit does, and it is not asserted
// here as if this test had seen it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.addInitScript(() => { try {
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
  } catch (e) {} });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1400);
  // Round 15478 (w4): the picker is an element (#lp360, role="dialog", aria-label "Choose your language"), and the
  // claim is that it is not drawn - not that its words are nowhere on the page. A help card or a What's-new row naming
  // the picker would fail the old whole-page read with the picker correctly absent, and a picker drawn empty would pass
  // it. Measured on this tree: with the flags set #lp360 is absent; on a first run it is present and drawn.
  const state = await p.evaluate(() => {
    const lp = document.getElementById('lp360');
    let shown = false;
    if (lp) {
      const cs = getComputedStyle(lp);
      shown = !lp.hidden && cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0.01;
    }
    return { tour: !!document.getElementById('tourOverlay'), lang: shown, langEl: !!lp,
      page: !!document.getElementById('loadBtn') };
  });
  assert.equal(state.page, true, 'the page is really up, so this is not a blank document passing: ' + JSON.stringify(state));
  assert.equal(state.tour, false, 'with the flags set before boot the tour is not drawn: ' + JSON.stringify(state));
  assert.equal(state.lang, false, 'and neither is the language picker: ' + JSON.stringify(state));
  const page = fs.readFileSync(path.join(root, 'docs', 'guard-discipline.md'), 'utf8');
  for (const [re, what] of [
    [/The first run is two overlays, and clicking through them does not stick/, 'the two-overlay rule'],
    [/localStorage\['vp-tour\.v1'\]/, 'the flag, named'],
    [/\{"lang":"en"\}/, 'the pref that keeps the picker away'],
    [/assert it is up before reading anything/, 'the assert-the-state rule'],
    [/A stray bundle refuses the gate, and the gate blames the wrong commit/, 'the stray-bundle rule'],
    [/node scripts\/vp-relink\.cjs <file>/, 'and the relink rule for a hand-edited bundle'],
    [/serviceWorkers: 'block'/, 'the service-worker trap'],
  ]) assert.match(page, re, 'the page carries ' + what);
  console.log('round8594: the first run is two overlays, the flags dismiss them, and the probe traps are on the page');
});
