// Round 17060 (w30): the glass ask dialog leaves the page behind it where it is.
//
// Measured on the base: with the ask open, a wheel over the page moved the document (scrollY 19033 -> 19633)
// and the card sat over a page that was sliding underneath it. The dialog's own semantics were already right -
// the card carries role="dialog", aria-modal="true" and aria-labelledby pointing at its message - so this guard
// pins those too, along with the focus behaviour that was already correct, so none of it can go quietly.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'dQw4w9WgXcQ', title: 'fixture video' }], later: [], favs: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-marks.v1', JSON.stringify({ dQw4w9WgXcQ: [{ t: 5, name: 'intro' }] }));
  });
  await boot();
  await p.waitForTimeout(1000);
  await require('./fake-saved-video.cjs')({ p, duration: 100 });
  await p.waitForTimeout(800);

  const chip = p.locator('#markList button[aria-label^="Rename moment"]').first();
  assert.equal(await chip.count(), 1, 'the rename chip is on the mark row');
  await chip.focus();
  await chip.click();
  await p.waitForFunction(() => !!document.getElementById('vpAskBg'), null, { timeout: 20000 });
  await p.waitForTimeout(400);

  const card = await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    const c = bg && bg.querySelector('.vp-ask-card');
    const lab = c && c.getAttribute('aria-labelledby');
    const l = lab ? document.getElementById(lab) : null;
    return { role: c && c.getAttribute('role'), modal: c && c.getAttribute('aria-modal'), labelledby: lab,
             label: l ? (l.textContent || '').trim() : null, focusInside: !!(document.activeElement && bg && bg.contains(document.activeElement)) };
  });
  assert.equal(card.role, 'dialog', 'the card is a dialog: ' + JSON.stringify(card));
  assert.equal(card.modal, 'true', 'and it says it is modal: ' + JSON.stringify(card));
  assert.ok(card.labelledby && card.label, 'and it is named by its own message: ' + JSON.stringify(card));
  assert.equal(card.focusInside, true, 'focus moved into the dialog: ' + JSON.stringify(card));

  // The page behind it must not move under a real wheel, and it must be the lock that stops it.
  const before = await p.evaluate(() => window.scrollY);
  await p.mouse.move(200, 300);
  await p.mouse.wheel(0, 600);
  await p.waitForTimeout(400);
  const locked = await p.evaluate(() => window.scrollY);
  assert.equal(locked, before, 'a wheel over the open ask does not move the page (' + before + ' -> ' + locked + ')');
  const ov = await p.evaluate(() => getComputedStyle(document.documentElement).overflow);
  assert.equal(ov, 'hidden', 'and the page says it is locked, got ' + ov);

  await p.keyboard.press('Escape');
  await p.waitForFunction(() => !document.getElementById('vpAskBg'), null, { timeout: 20000 });
  await p.waitForTimeout(300);
  const after = await p.evaluate(() => ({ y: window.scrollY, ov: getComputedStyle(document.documentElement).overflow,
    active: (document.activeElement && document.activeElement.getAttribute('aria-label')) || null }));
  assert.notEqual(after.ov, 'hidden', 'closing the ask unlocks the page: ' + JSON.stringify(after));
  assert.equal(after.y, before, 'and the page is where it was: ' + JSON.stringify(after));
  assert.equal(after.active, 'Rename moment 0:05', 'focus came back to the chip that opened it: ' + JSON.stringify(after));
  console.log('PASS the open ask locks the page, keeps its dialog semantics, and hands focus back');
});
