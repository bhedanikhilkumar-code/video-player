// Round 8400 (worker 4): every disabled control in the player now points at the card line that explains it.
//
// The sweep found 21 disabled controls in the player and no reason on any of them. Reading the DOM showed they are not
// a transport pad at all: the labels "Play or pause", "Back 10 seconds", "Volume up" belong to the scan grid's cells,
// and every one of them sits in one of two cards that already maintain a status line naming the missing piece. So this
// is wiring, not copy - the sentence existed, and only the reference was missing.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1500);
  const r = await p.evaluate(() => {
    const read = (cardId, lineId) => {
      const card = document.getElementById(cardId);
      const line = document.getElementById(lineId);
      if (!card || !line) return { missing: true };
      const off = Array.prototype.filter.call(card.querySelectorAll('[aria-disabled="true"], button:disabled'),
        (c) => { const cs = getComputedStyle(c), b = c.getBoundingClientRect(); return cs.display !== 'none' && b.height > 0; });
      return {
        count: off.length,
        referencing: off.filter((c) => c.getAttribute('aria-describedby') === lineId).length,
        silent: off.filter((c) => !c.getAttribute('aria-describedby')).map((c) => (c.getAttribute('aria-label') || c.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 24)),
        lineText: (line.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60)
      };
    };
    const scan = read('switchCard431', 'switchStatus431');
    const dwell = read('dwellCard432', 'dwellStatus432');
    // a control that is not disabled must not carry the reference
    const live = Array.prototype.filter.call(document.querySelectorAll('#switchCard431 button:not(:disabled):not([aria-disabled="true"])'),
      (c) => c.getAttribute('aria-describedby') === 'switchStatus431').length;
    return { scan, dwell, liveReferencing: live };
  });
  console.log('  scan card: ' + r.scan.count + ' disabled, ' + r.scan.referencing + ' referencing; line says "' + r.scan.lineText + '"');
  console.log('  pointer-rest card: ' + r.dwell.count + ' disabled, ' + r.dwell.referencing + ' referencing; line says "' + r.dwell.lineText + '"');
  assert.ok(!r.scan.missing && !r.dwell.missing, 'both cards and their status lines are on the page');
  assert.ok(r.scan.count > 0 && r.dwell.count > 0, 'both cards still hold disabled controls, or this proves nothing');
  assert.equal(r.scan.referencing, r.scan.count, 'every disabled control in the scan card must reference its status line; silent: ' + r.scan.silent.join(', '));
  assert.equal(r.dwell.referencing, r.dwell.count, 'every disabled control in the pointer-rest card must reference its status line; silent: ' + r.dwell.silent.join(', '));
  assert.ok(/Load a video first/.test(r.scan.lineText), 'the scan line must name the missing piece, not just the state');
  assert.ok(/Load a video first/.test(r.dwell.lineText), 'the pointer-rest line must name the missing piece');
  assert.equal(r.liveReferencing, 0, 'a control that is not disabled must not carry the disabled reason');
  console.log('PASS: every disabled control in the player references the card line that names the missing piece, and ' +
    'no enabled control carries it');
});
