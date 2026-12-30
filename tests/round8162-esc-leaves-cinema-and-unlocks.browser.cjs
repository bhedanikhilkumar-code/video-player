/* Round 8162 (w2): the last two things the Esc row promises, both entered the way a person enters them - the
   Cinema chip and the lock pill - and left with Esc. With round 8159 (the library search box) and round 8161
   (the command palette), all four clauses of that row are now driven.
   Read off the app: cinema is the html class the veil is styled from plus the chip's own aria-pressed, and the
   touch lock is the veil element itself plus the lock pill's aria-pressed - not flags the test set.
   Which Esc handler a person relies on, because two closing one overlay is fine until one is changed:
   - the command palette has two, the overlay's own keydown and a document-level one; removing either alone
     changes nothing (round 8161's first mutation attempt proved that), so neither is redundant by itself;
   - cinema mode has exactly one, a document keydown that calls cinemaSet(false);
   - the touch lock has exactly one, a document keydown that calls touchLockOff().
   Not driven here: Esc while a popover or a tip is open (other handlers on the same key), which is not part of
   this row. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  await pick([files[0]]);
  await p.waitForFunction(() => { const v = document.querySelector('#lpVideo'); return v && isFinite(v.duration); }, null, { timeout: 30000 });
  const state = () => p.evaluate(() => ({
    cinema: document.documentElement.classList.contains('cinema-on'),
    cinemaPressed: (document.getElementById('cinemaBtn') || {}).getAttribute ? document.getElementById('cinemaBtn').getAttribute('aria-pressed') : null,
    veil: !!document.querySelector('.vp-lock-veil'),
    lockPressed: (document.getElementById('lockBtn') || {}).getAttribute ? document.getElementById('lockBtn').getAttribute('aria-pressed') : null,
  }));

  // Cinema mode, in and out.
  let s = await state();
  assert.equal(s.cinema, false, 'cinema mode starts off: ' + JSON.stringify(s));
  await p.evaluate(() => document.getElementById('cinemaBtn').click());
  await p.waitForTimeout(400);
  s = await state();
  assert.equal(s.cinema, true, 'the Cinema chip turns it on: ' + JSON.stringify(s));
  assert.equal(s.cinemaPressed, 'true', 'and the chip says so: ' + JSON.stringify(s));
  await p.keyboard.press('Escape');
  await p.waitForTimeout(400);
  s = await state();
  assert.equal(s.cinema, false, 'Esc leaves cinema mode: ' + JSON.stringify(s));
  assert.equal(s.cinemaPressed, 'false', 'and the chip says so again: ' + JSON.stringify(s));

  // The touch lock, in and out.
  s = await state();
  assert.equal(s.veil, false, 'no lock veil to begin with: ' + JSON.stringify(s));
  await p.evaluate(() => document.getElementById('lockBtn').click());
  await p.waitForTimeout(400);
  s = await state();
  assert.equal(s.veil, true, 'the lock pill puts the veil over the page: ' + JSON.stringify(s));
  assert.equal(s.lockPressed, 'true', 'and the pill says it is locked: ' + JSON.stringify(s));
  await p.keyboard.press('Escape');
  await p.waitForTimeout(400);
  s = await state();
  assert.equal(s.veil, false, 'Esc unlocks it: ' + JSON.stringify(s));
  assert.equal(s.lockPressed, 'false', 'and the pill says so: ' + JSON.stringify(s));
});
