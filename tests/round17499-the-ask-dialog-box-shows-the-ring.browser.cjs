// GUARD-BUDGET: 150 s - it boots once, opens the app's own ask dialog and tabs to the text box inside it.
// Run: node tests/round17499-the-ask-dialog-box-shows-the-ring.browser.cjs
// Round 17499 (w16): the app draws a 3px :focus-visible ring on every control. The text box inside its own ask dialog
// (vpAsk/vpConfirm, the glass dialog that replaced prompt()) sets outline:none at ID+class specificity - #vpAskBg
// .vp-ask-in - which beats the app's plain :focus-visible rule, and nothing puts the ring back for that box. Measured on
// the tip with the copy-link dialog open: the Cancel and Save chips in the same card read "3px solid rgb(54,129,111)"
// when tabbed to, and the box beside them read "3px none" with only its 1px border colour shifting. A person tabbing
// through the dialog loses the ring on the one control they have to type in.
//
// Two halves, because a fix that simply hides the box would pass the first: the dialog's chips still show the ring, so
// the guard proves the ring is working in that card and only the box was missing it.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');

// This guard reads computed style and never touches the pointer, so the fine pass is the whole property.
process.env.VP_TEST_POINTER = 'fine';
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForTimeout(3000);

  const opened = await p.evaluate(() => {
    if (typeof window.vpAsk !== 'function') return false;
    window.vpAsk('Copy this link', 'https://example.test/x', { withInput: true, readonly: true, okLabel: 'Done' });
    return true;
  });
  assert.ok(opened, 'the app still has its own ask dialog');
  await p.waitForTimeout(600);

  let box = null;
  const chips = [];
  for (let i = 0; i < 8 && !box; i++) {
    await p.keyboard.press('Tab');
    const rec = await p.evaluate(() => {
      const el = document.activeElement;
      if (!el || !el.closest || !el.closest('#vpAskBg')) return null;
      const cs = getComputedStyle(el);
      return {
        tag: el.tagName, cls: String(el.className), fv: el.matches(':focus-visible'),
        ow: cs.outlineWidth, os: cs.outlineStyle, off: cs.outlineOffset, border: cs.borderColor,
      };
    });
    if (!rec) continue;
    if (rec.tag === 'INPUT') box = rec;
    else chips.push(rec);
  }

  assert.ok(box, 'Tab reaches the text box inside the dialog');
  assert.ok(box.fv, 'the browser counts that as keyboard focus: ' + JSON.stringify(box));
  console.log('ok: the box reads ' + JSON.stringify(box));
  assert.equal(box.os, 'solid', 'the box shows a ring, not only a border colour: ' + JSON.stringify(box));
  assert.equal(box.ow, '3px', 'and it is the 3px ring the rest of the app shows: ' + JSON.stringify(box));

  // the dialog's own chips, so a fix that hides the box cannot pass
  const ringed = chips.filter((c) => c.os === 'solid' && c.ow === '3px');
  assert.ok(chips.length >= 1, 'the dialog has controls beside the box: ' + JSON.stringify(chips));
  assert.equal(ringed.length, chips.length, 'every one of them still shows the same ring: ' + JSON.stringify(chips));

  console.log('PASS round17499: the ask dialog\'s text box shows the ring the rest of the app shows');
});
