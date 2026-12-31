// Round 12454 (w16): aria-expanded is a promise in two halves - "there is a thing" and "it is open or closed". On its own
// it tells a screen-reader user that something changed and never says what, so the only way to find the panel is to hunt
// the page for it. Measured on the tip: every one of these toggles sets aria-expanded and none carries aria-controls, and
// pressing one leaves focus where it was, so nothing is announced, nothing is named, and the panel appears somewhere the
// person is not.
//
// This walks every control in the app that carries aria-expanded and requires it to name the element it opens.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

require('./round538-harness.cjs')(async ({ p }) => {
  await p.waitForTimeout(1800);
  const out = await p.evaluate(() => {
    const bad = [];
    document.querySelectorAll('[aria-expanded]').forEach((el) => {
      const c = (el.getAttribute('aria-controls') || '').trim();
      const name = el.id || (el.className || '').toString().slice(0, 30) || el.tagName;
      if (!c) { bad.push({ name, why: 'no aria-controls' }); return; }
      const missing = c.split(/\s+/).filter((id) => !document.getElementById(id));
      if (missing.length) bad.push({ name, why: 'aria-controls points at nothing: ' + missing.join(' ') });
    });
    // the other half: a panel that was given a region role must carry a name, or the thing that appeared is still anonymous
    const unnamedRegions = [];
    document.querySelectorAll('[role="region"]').forEach((el) => {
      const lab = el.getAttribute('aria-labelledby');
      const named = (el.getAttribute('aria-label') || '').trim() || (lab && lab.split(/\s+/).every((id) => document.getElementById(id)));
      if (!named) unnamedRegions.push(el.id || (el.className || '').toString().slice(0, 30));
    });
    return { total: document.querySelectorAll('[aria-expanded]').length, bad,
             regions: document.querySelectorAll('[role="region"]').length, unnamedRegions };
  });
  console.log('controls that carry aria-expanded: ' + out.total + ', of those not naming what they open: ' + out.bad.length);
  console.log('named regions: ' + out.regions + ', of those carrying no name: ' + out.unnamedRegions.length);
  for (const b of out.bad.slice(0, 40)) console.log('  ' + b.name + ' - ' + b.why);
  assert.equal(out.unnamedRegions.length, 0, 'a region names itself (' + out.unnamedRegions.join(', ') + ')');
  assert.equal(
    out.bad.length, 0,
    'a control that says expanded names the element it expanded (' + out.bad.length + ' of ' + out.total + ' do not)'
  );
});
