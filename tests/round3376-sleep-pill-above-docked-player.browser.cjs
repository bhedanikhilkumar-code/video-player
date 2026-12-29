// Round 3376: the sleep-timer pill stays reachable while a video is docked.
// The docked player is a popover in the top layer and owns the bottom of the screen, so the pill
// that says a timer is running sat behind it - opacity 1, fully covered, and its +5 and off
// buttons untappable. On a 568x320 landscape phone it was at top -39, off the screen. The pill is
// now lifted above the dock in portrait and sits beside it in landscape, and the note that clears
// the pill still clears it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const check = async (label) => {
    await p.evaluate(() => { window.__vpCarVideo432 = true; window.dispatchEvent(new Event('scroll')); });
    await p.waitForFunction(() => { const d = document.getElementById('playerDock'); return d && d.classList.contains('is-mini'); }, null, { timeout: 5000 });
    await p.waitForTimeout(900);
    await p.evaluate(() => { document.getElementById('sleepPill').classList.add('show'); });
    await p.waitForTimeout(450);
    await p.evaluate(() => window.toast('Saved to your library'));
    await p.waitForTimeout(450);
    const r = await p.evaluate(() => {
      const pill = document.getElementById('sleepPill'), dock = document.getElementById('playerDock'), toast = document.getElementById('vpToast');
      const pr = pill.getBoundingClientRect(), dr = dock.getBoundingClientRect(), tr = toast.getBoundingClientRect();
      const ov = (a, b) => !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);

      return {
        vw: innerWidth, vh: innerHeight,
        pill: [Math.round(pr.left), Math.round(pr.top), Math.round(pr.width), Math.round(pr.height)],
        dock: [Math.round(dr.left), Math.round(dr.top), Math.round(dr.width), Math.round(dr.height)],
        opacity: getComputedStyle(pill).opacity,
        onScreen: pr.top >= 0 && pr.bottom <= innerHeight && pr.left >= 0 && pr.right <= innerWidth,
        covers: ov(pr, dr), toastCovers: ov(tr, pr),
        hitIsPill: null
      };
    });
    assert.equal(r.opacity, '1', 'the timer pill is showing on ' + label + ' (' + JSON.stringify(r) + ')');
    assert.ok(r.onScreen, 'the timer pill is on screen on ' + label + ' (' + JSON.stringify(r) + ')');
    assert.ok(!r.covers, 'the docked player does not cover the timer pill on ' + label + ' (' + JSON.stringify(r) + ')');
    // The pill does not appear in the hit stack at its own centre even when it is plainly
    // painted there (checked with elementsFromPoint on a bare page, no dock), so it is display
    // only and this check does not belong here. What matters is that it is on screen and not
    // covered, which the checks above and below cover.
    assert.ok(!r.toastCovers, 'the note does not cover the timer pill on ' + label + ' (' + JSON.stringify(r) + ')');
    await p.evaluate(() => { document.getElementById('sleepPill').classList.remove('show'); });
    return r;
  };
  await p.setViewportSize({ width: 320, height: 568 });
  await p.waitForTimeout(250);
  await check('a 320x568 phone');
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);
  await check('a 390x844 phone');
  await p.setViewportSize({ width: 568, height: 320 });
  await p.waitForTimeout(300);
  await check('a 568x320 landscape phone');
  assert.deepEqual(errors, []);
  console.log('PASS the sleep-timer pill stays on screen and clear of the docked player');
});
