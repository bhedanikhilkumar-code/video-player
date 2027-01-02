// Round 8411 (worker 4): the six sliders in the player card fit the card body, at 320px and at the card's normal width.
//
// The browser gives a range input 2px of margin on each side. With width:100% that made every slider 4px wider than the
// body it sits in, and the card clips what it overflows - so 2px disappeared from each end of the track, which is the
// thumb going out of sight when it is dragged to an end. This measures the box a person sees: the slider's own box
// against the body's content box, and whether the body has anything to clip.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p }) => {
  const IDS = ['lpGain', 'lpZoom', 'lpEqB', 'lpEqM', 'lpEqT', 'lpBal'];
  const measure = () => p.evaluate((ids) => {
    const ctl = document.getElementById('lpCtl');
    if (ctl) ctl.hidden = false;   // the state the load path puts the card in
    return ids.map((id) => {
      const el = document.getElementById(id);
      if (!el) return { id, missing: true };
      const r = el.getBoundingClientRect();
      const par = el.parentElement;
      const pr = par.getBoundingClientRect();
      const ps = getComputedStyle(par);
      const left = pr.left + parseFloat(ps.paddingLeft);
      const right = pr.right - parseFloat(ps.paddingRight);
      return {
        id,
        width: Math.round(r.width),
        leftPast: Math.round((left - r.left) * 100) / 100,
        rightPast: Math.round((r.right - right) * 100) / 100,
        clipped: par.scrollWidth - par.clientWidth,
      };
    });
  }, IDS);

  for (const width of [320, 390]) {
    await p.setViewportSize({ width, height: 900 });
    await p.waitForTimeout(900);
    const rows = await measure();
    rows.forEach((r) => {
      assert.equal(r.missing, undefined, r.id + ' is in the card');
      assert.ok(r.leftPast <= 0.5, r.id + ' must not start left of its body at ' + width + 'px: ' + r.leftPast + 'px past');
      assert.ok(r.rightPast <= 0.5, r.id + ' must not run past its body at ' + width + 'px: ' + r.rightPast + 'px past');
      assert.ok(r.clipped <= 0, r.id + "'s body has " + r.clipped + 'px to clip at ' + width + 'px, so the track ends are cut');
      assert.ok(r.width >= 200, r.id + ' keeps the full width of the card: ' + r.width + 'px');
    });
    console.log('  ' + width + 'px: ' + rows.map((r) => r.id + ' ' + r.width + 'px, ' + r.rightPast + 'px past, clip ' + r.clipped).join(' | '));
  }
  console.log('PASS: all ' + IDS.length + ' sliders in the player card sit inside their body with nothing to clip, at 320px and at 390px');
});
