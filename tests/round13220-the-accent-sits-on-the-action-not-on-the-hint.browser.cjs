// Round 13220 (worker 8): in the local player the accent sat on the wrong thing. Measured at 360x640 with nothing picked,
// the pick row was two plain chips - "📁 Choose files" 125x48 and "📂 Choose a folder" 147x48 - while "Swipe to change file",
// a toggle rather than an action, carried .chip.active and with it the teal. The one chip styled as primary was the one
// thing that opens nothing.
// Asserted here: "Choose files" is the primary - its painted background differs from both its neighbour and the toggle, and
// it is the accent colour; the toggle is plain, matching the neighbour's background; and all three still stand on the 44px
// floor and still answer their own centres, so the hierarchy moved nothing out of reach.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 360, height: 640 });
  await boot();
  await p.evaluate(() => document.getElementById('lpPickRow').scrollIntoView({ block: 'center' }));
  const read = async (label) => {
    for (let i = 0; i < 4; i++) await p.waitForTimeout(200);
    const m = await p.evaluate(() => {
      const q = (id) => document.getElementById(id);
      const paint = (el) => {
        if (!el) return null;
        const cs = getComputedStyle(el), b = el.getBoundingClientRect();
        const hit = document.elementFromPoint(Math.round(b.left + b.width / 2), Math.round(b.top + b.height / 2));
        return { bg: cs.backgroundColor + ' | ' + cs.backgroundImage.slice(0, 40), border: cs.borderTopColor, color: cs.color,
          weight: cs.fontWeight, h: Math.round(b.height), w: Math.round(b.width),
          hitIsMe: !!(hit && (hit === el || el.contains(hit))), hitId: hit ? (hit.id || hit.tagName) : null };
      };
      const root = getComputedStyle(document.documentElement);
      return { vw: innerWidth, vh: innerHeight, teal: root.getPropertyValue('--teal').trim(),
        pick: paint(q('lpPickBtn')), folder: paint(q('lpFolderBtn')), swipe: paint(q('lpSwipeToggle3383')),
        pickPressed: q('lpSwipeToggle3383') ? q('lpSwipeToggle3383').getAttribute('aria-pressed') : null };
    });
    console.log(label + ' ' + JSON.stringify(m));
    return m;
  };
  const a = await read('A nothing-picked');
  assert.ok(a.pick && a.folder && a.swipe, 'the pick row is not all there - ' + JSON.stringify([a.pick, a.folder, a.swipe]));
  assert.ok(a.pick.h >= 44 && a.folder.h >= 44 && a.swipe.h >= 44, 'a control in the pick row fell under the 44px floor - ' + JSON.stringify([a.pick.h, a.folder.h, a.swipe.h]));
  assert.ok(a.pick.hitIsMe && a.folder.hitIsMe && a.swipe.hitIsMe, 'a control in the pick row does not answer its own centre - ' + JSON.stringify([a.pick.hitId, a.folder.hitId, a.swipe.hitId]));
  assert.notEqual(a.pick.bg, a.folder.bg, 'the primary action is painted the same as the button beside it, so nothing marks it as the first thing to press - both ' + a.pick.bg);
  assert.notEqual(a.pick.bg, a.swipe.bg, 'the primary action and the swipe toggle are painted the same - ' + a.pick.bg);
  assert.ok(/rgb\(58, 138, 119\)/.test(a.pick.bg), 'the primary action is not painted the accent - ' + a.pick.bg);
  assert.equal(a.swipe.bg, a.folder.bg, 'the swipe toggle is painted differently from a plain chip, so the accent is still on the hint - toggle ' + a.swipe.bg + ', plain ' + a.folder.bg);
  assert.equal(a.pickPressed, 'true', 'the swipe toggle is not in its on state, so this reading is not the one it claims - aria-pressed ' + a.pickPressed);
  await p.screenshot({ path: '/downloads/lp-pick-primary.png' });
  console.log('PASS the pick row puts the accent on the action that opens a file and leaves the swipe toggle plain');
});
