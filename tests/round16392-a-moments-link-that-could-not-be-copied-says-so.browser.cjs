// Round 16392 (w19): the guard round 16334 left out - the Saved moments card's link chip under a refused clipboard.
//
// Round 16334 fixed two chips that copied a link and said nothing when the browser refused: the loop library's link chip
// and this one, the moments card's "Copy moments link". It guarded the loop chip only, because the moments chip needs a
// video with saved moments before its card offers the link, and the loop card does not. This is that guard.
//
// The moments chip cannot be reached from a file opened off this device - the app answers "This needs a saved video, not a
// file opened from this device." - so the page is opened the way a shared link opens it, ?v=<id>, with one saved moment for
// that id in vp-marks.v1. That is the state the chip's own paint reads (it is disabled without a moment), and the refusal
// path does not depend on playback.
//
// The refusal is driven for real: navigator.clipboard.writeText rejects and document.execCommand("copy") returns false, so
// vpCopySafe's own fallback cannot succeed either. The guard proves the refusal is detectable before it reads a result.
const test = require('node:test');
const assert = require('node:assert');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const ID = 'r16392momo1';
  await p.addInitScript(({ ID }) => {
    try {
      if (!localStorage.getItem('vp-tour.v1')) localStorage.setItem('vp-tour.v1', '1');
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      if (!pr.lang) { pr.lang = 'en'; pr.lowFxHinted = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(pr)); }
      if (!localStorage.getItem('vp-marks.v1')) {
        localStorage.setItem('vp-marks.v1', JSON.stringify({ [ID]: [{ t: 12, name: 'hit' }] }));
      }
    } catch (e) {}
    window.__copyRefused = 0;
    try {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: function () { window.__copyRefused++; return Promise.reject(new Error('blocked')); } },
      });
    } catch (e) {}
    try {
      document.execCommand = function (cmd) { if (String(cmd) === 'copy') { window.__copyRefused++; return false; } return false; };
    } catch (e) {}
  }, { ID });

  await boot();
  const origin = new URL(p.url()).origin;
  await p.goto(origin + '/?v=' + ID + '&cb=538-tests', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 90000 });
  await p.waitForTimeout(3500);

  // premise 1: the clipboard stub is the browser this run talks to
  const stub = await p.evaluate(() => {
    const c = navigator.clipboard && navigator.clipboard.writeText;
    if (typeof c !== 'function') return false;
    return c('x').then(() => false, () => true);
  });
  assert.equal(stub, true, 'premise: the clipboard stub is installed and rejects');

  // premise 2: the app's own copy helper reports the refusal, so a refusal is detectable from inside the page
  const helperOk = await p.evaluate(() => new Promise((res) => {
    let seen = null;
    const done = (ok) => { if (seen === null) { seen = ok; res(seen); } };
    if (typeof window.vpCopySafe === 'function') window.vpCopySafe('probe', done); else res('no-helper');
    setTimeout(() => { if (seen === null) res('timeout'); }, 4000);
  }));
  assert.equal(helperOk, false, 'premise: vpCopySafe reports ok=false when the clipboard refuses, saw ' + JSON.stringify(helperOk));

  // premise 3: the moments card offers its link chip, enabled, for a video with one saved moment
  const chip = await p.evaluate(() => {
    const b = document.getElementById('markLinkBtn299');
    return b ? { disabled: !!b.disabled, label: (b.getAttribute('aria-label') || '') } : null;
  });
  assert.ok(chip, 'premise: the moments card carries its link chip');
  assert.equal(chip.disabled, false, 'premise: the link chip is enabled for a video with a saved moment, saw ' + JSON.stringify(chip));

  await p.evaluate(() => { const b = document.getElementById('markLinkBtn299'); if (b) b.click(); });

  // the refusal is said in a sentence a person can read. The note is on screen for about three seconds, so it is waited
  // for the moment the click lands rather than read after a pause - a fixed pause read it after it had already cleared.
  await p.waitForFunction(() => {
    const t = document.getElementById('vpToast');
    return !!t && /Could not copy - select the text and copy it by hand\./.test(t.textContent || '');
  }, null, { timeout: 20000 }).catch(() => {});
  const said = await p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  assert.match(said, /Could not copy - select the text and copy it by hand\./,
    'the refusal is said in a sentence a person can read, saw ' + JSON.stringify(said));

  // the link itself is on screen: round 8420's rule that the refusal's advice has to point at something
  const onScreen = await p.evaluate(() => {
    const vals = [...document.querySelectorAll('input, textarea')].map((e) => e.value || '');
    return vals.filter((v) => /marks=/.test(v));
  });
  assert.equal(onScreen.length > 0, true,
    'a refused copy shows the link on screen so the advice can be followed, saw ' + JSON.stringify(onScreen));

  console.log('round16392: chip=' + JSON.stringify(chip) + ' link=' + JSON.stringify(onScreen) + ' toast=' + JSON.stringify(said));
}).catch((e) => { console.error(e); process.exitCode = 1; });
