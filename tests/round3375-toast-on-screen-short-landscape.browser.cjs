// Round 3375: a toast must stay on screen even when the docked player is taller than the phone.
// The toast clears the docked mini player by the dock's measured height, and on a short
// landscape phone (568x320) that height plus the note is taller than the viewport, so the note
// was pushed clean off the top edge (measured top -35) and its confirmation was never seen.
// The lift is now capped so the note always has room inside the viewport.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const dock = async () => {
    await p.evaluate(() => { window.__vpCarVideo432 = true; window.dispatchEvent(new Event('scroll')); });
    await p.waitForFunction(() => { const d = document.getElementById('playerDock'); return d && d.classList.contains('is-mini'); }, null, { timeout: 5000 });
    await p.waitForTimeout(900);
  };
  const note = async (label) => {
    await p.evaluate(() => window.toast('Saved to your library'));
    await p.waitForTimeout(400);
    const r = await p.evaluate(() => {
      const t = document.getElementById('vpToast').getBoundingClientRect();
      return { top: Math.round(t.top), bottom: Math.round(t.bottom), left: Math.round(t.left), right: Math.round(t.right), vw: innerWidth, vh: innerHeight };
    });
    assert.ok(r.top >= 0 && r.bottom <= r.vh && r.left >= 0 && r.right <= r.vw,
      'the note is fully on screen on ' + label + ' (' + JSON.stringify(r) + ')');
    return r;
  };

  // A short landscape phone: the docked player is taller than the viewport itself.
  await p.setViewportSize({ width: 568, height: 320 });
  await p.waitForTimeout(250);
  await dock();
  const small = await note('a 568x320 landscape phone');
  // The entrance spring hard-codes translate(-50%), so the note anchored at the left edge needs
  // its own left-anchored copy of it. A malformed keyframes block silently dropped the animation
  // (and the ::after sheen with it), so the name and the sheen are checked, not just the position.
  const spring = await p.evaluate(() => {
    window.toast('Saved to your library');
    const t = document.getElementById('vpToast');
    const cs = getComputedStyle(t);
    return { name: cs.animationName, sheen: getComputedStyle(t, '::after').content };
  });
  assert.equal(spring.name, 'vpToastInLeft', 'the landscape note uses the left-anchored spring (' + JSON.stringify(spring) + ')');
  assert.notEqual(spring.sheen, 'none', 'the toast sheen survived the keyframes block (' + JSON.stringify(spring) + ')');
  await p.waitForTimeout(700);
  const smallDock = await p.evaluate(() => { const d = document.getElementById('playerDock').getBoundingClientRect(); return { left: Math.round(d.left), top: Math.round(d.top) }; });
  assert.ok(small.right <= smallDock.left, 'the note sits beside the dock, not under it (' + JSON.stringify({ small, smallDock }) + ')');

  // A normal landscape phone keeps the note beside the dock, low on the screen.
  await p.setViewportSize({ width: 844, height: 390 });
  await p.waitForTimeout(400);
  const wide = await note('an 844x390 landscape phone');
  assert.ok(wide.bottom >= wide.vh - 30, 'on a landscape phone the note sits low beside the dock (' + JSON.stringify(wide) + ')');

  // And portrait is unchanged: the note sits above the dock.
  await p.setViewportSize({ width: 320, height: 568 });
  await p.waitForTimeout(400);
  const tall = await note('a 320x568 portrait phone');
  assert.ok(tall.bottom < tall.vh - 200, 'the note still clears the docked player in portrait (' + JSON.stringify(tall) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the note stays on screen with the docked player on short phones');
});
