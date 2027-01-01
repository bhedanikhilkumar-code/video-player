// Round 17595 (w13): `__vpAddStyle` appended every rule to a live <style> element, and each append made the browser
// recalculate style for the whole page - 3 to 11.8 ms a call on the boot page. One plain rule goes in through insertRule
// now (0.2 ms), at the end of the sheet so the cascade order stays the call order; anything else keeps the old text path.
// This guard holds the cost (a simple rule must not cost milliseconds), the synchronous behaviour (computed style changes in
// the same task as the call), the same computed values through both paths, and that a two-rule string really takes the
// fallback path.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(1200);
  const out = await p.evaluate(() => {
    const probe = document.createElement('div');
    probe.id = 'guard17595probe';
    probe.innerHTML = '<span class="guard17595a">a</span><span class="guard17595b">b</span>';
    document.body.appendChild(probe);
    const a = probe.querySelector('.guard17595a');
    const b = probe.querySelector('.guard17595b');
    const before = getComputedStyle(a).color;
    const t0 = performance.now();
    window.__vpAddStyle('.guard17595a{color:rgb(1, 2, 3)}');
    const cost = performance.now() - t0;
    const after = getComputedStyle(a).color;
    const fbBefore = window.__vpAddStyle.fallbacks;
    window.__vpAddStyle('.guard17595b{color:rgb(1, 2, 3)}\n.guard17595b{outline-width:0px}');
    const fbAfter = window.__vpAddStyle.fallbacks;
    const bColor = getComputedStyle(b).color;
    const parts = window.__vpAddStyle.count();
    const css = window.__vpAddStyle.css();
    return { before, after, cost, aColor: after, bColor, fbBefore, fbAfter, parts, cssHasBoth: css.indexOf('.guard17595a') >= 0 && css.indexOf('.guard17595b') >= 0 };
  });
  assert.notEqual(out.before, 'rgb(1, 2, 3)', 'the probe element starts with its own colour (' + out.before + ')');
  assert.equal(out.after, 'rgb(1, 2, 3)', 'computed style changes in the same task as the call');
  assert.equal(out.bColor, 'rgb(1, 2, 3)', 'a two-rule string still applies through the text path');
  assert.ok(out.cssHasBoth, 'add.css() still returns every rule that was added');
  assert.ok(out.parts > 200, 'add.count() still counts every rule (' + out.parts + ')');
  assert.ok(out.cost <= 2, 'a single rule reaches the sheet without re-laying the page (' + Math.round(out.cost * 10) / 10 + ' ms)');
  assert.equal(typeof out.fbAfter, 'number', 'the pool counts the rules that took the text path');
  assert.ok(out.fbAfter > out.fbBefore, 'a two-rule string is counted as a fallback (' + out.fbBefore + ' -> ' + out.fbAfter + ')');
  console.log('PASS a simple rule cost ' + (Math.round(out.cost * 100) / 100) + ' ms, computed style changed in the same task, both paths give rgb(1, 2, 3), and ' + (out.fbAfter - out.fbBefore) + ' fallback(s) counted');
});
