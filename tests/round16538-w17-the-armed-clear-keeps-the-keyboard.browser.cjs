// Round 16538 (lane w17): the storage card's armed Clear keeps the keyboard and says it is armed.
// Every row in "Manage app storage" clears on the second press: the first arms the chip (its text and accessible name become
// "Tap again to clear ..."), the second wipes the store for good. Measured on the base with a saved-moments row: the first
// press repainted the card, which replaced the chip that had been pressed - document.activeElement was the page body, nothing
// was said, and the hint does not change for an ordinary store. The row stayed armed, so the next time a keyboard user
// reached that chip one press cleared the store permanently.
//
// The pin carries the fix's own promise and the neighbours it must not break: the first press still arms the chip (its name
// says so), the same row's chip takes the focus back, the app says it once, the store is still there after the first press,
// and the second press still clears it for good.
// GUARD-BUDGET: 120 s - measured 24 s on this box: one boot pair from the harness, one seed and reload, one arming
// press, one clearing press.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const chip = () => p.evaluate(() => {
    const bs = [...document.querySelectorAll('#storageRows298 button')];
    const b = bs.find((x) => /vp-marks\.v1/.test(x.getAttribute('aria-label') || ''));
    const a = document.activeElement;
    const t = document.getElementById('vpToast');
    return {
      found: !!b,
      label: b ? b.getAttribute('aria-label') : null,
      text: b ? (b.textContent || '').trim() : null,
      focusLabel: a ? (a.getAttribute && a.getAttribute('aria-label')) || a.id || a.tagName : 'none',
      toast: t ? (t.textContent || '').trim() : ''
    };
  });
  const stored = () => p.evaluate(() => localStorage.getItem('vp-marks.v1') !== null);

  await p.evaluate(() => {
    localStorage.setItem('vp-marks.v1', JSON.stringify({ dQw4w9WgXcQ: [{ t: 12, name: 'intro' }] }));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(2000);
  // the card is in the help section, which starts collapsed
  await p.evaluate(() => {
    const card = document.getElementById('storageCard298');
    const s = card && card.closest('section');
    if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); }
    card.open = true;
    card.scrollIntoView({ block: 'center' });
  });
  await p.waitForTimeout(700);

  // premise: the row is there, unarmed, and its store is held
  const before = await chip();
  assert.equal(before.found, true, 'premise: the saved-moments row is on the card');
  assert.equal(before.label, 'Clear Saved moments (vp-marks.v1)', 'premise: the chip names its own row, it reads "' + before.label + '"');
  assert.equal(await stored(), true, 'premise: the store is held before the press');

  // the arming press: the chip says it is armed, keeps the keyboard, and the app says it once
  await p.click('#storageRows298 button[aria-label="Clear Saved moments (vp-marks.v1)"]');
  await p.waitForTimeout(900);
  const armed = await chip();
  assert.equal(armed.label, 'Tap again to clear Saved moments (vp-marks.v1)', 'the press armed the chip, it reads "' + armed.label + '"');
  assert.equal(await stored(), true, 'the arming press did not clear the store');
  assert.equal(armed.focusLabel, 'Tap again to clear Saved moments (vp-marks.v1)',
    'the repaint handed the keyboard back to the same row\'s chip; it landed on ' + armed.focusLabel);
  assert.equal(/Tap Clear again/.test(armed.toast), true, 'the app said it is armed, the note read "' + armed.toast + '"');

  // the second press still clears it for good
  await p.click('#storageRows298 button[aria-label="Tap again to clear Saved moments (vp-marks.v1)"]');
  await p.waitForTimeout(600);
  assert.equal(await stored(), false, 'the second press cleared the store');
});
