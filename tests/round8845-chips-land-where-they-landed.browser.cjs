// Round 8845: the jump chips still land where they landed before.
//
// The thirteen handlers ask fileLen8845 for the length now instead of reading v.duration. On a file whose
// length the element knows normally that answer is the element's own duration, so the arithmetic has to be
// unchanged: the middle at half, a quarter at a quarter, ten percent at a tenth, near-the-end a second
// before the end. Run on the tree before this and on this one; the numbers are the same on both.
//
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8845-chips-land-where-they-landed.browser.cjs
const assert = require('node:assert/strict');
const { waitForNote } = require('./toast-reading.cjs');
require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  const st = () => p.evaluate(() => { const v = document.getElementById('lpVideo'); return { t: +v.currentTime.toFixed(3), dur: +v.duration.toFixed(3), paused: v.paused }; });
  const press = async (id, note) => {
    const b = p.locator(id);
    await b.evaluate(el => { for (let x = el.parentElement; x; x = x.parentElement) if (x.tagName === 'DETAILS') x.open = true; });
    await b.click();
    await waitForNote(p, note);
    return st();
  };
  await pick([files[0]]);
  const d = (await st()).dur;
  assert.ok(d > 30 && d < 40, 'the harness clip has its usual length (' + d + ')');
  const seen = [];
  let s = await press('#lpMidBtn', /^Jump to the middle$/); seen.push(['middle', s.t, +(d / 2).toFixed(3)]);
  assert.ok(Math.abs(s.t - d / 2) < 0.05, 'the middle chip lands at half the file (' + s.t + ' of ' + d + ')');
  s = await press('#lpQuarterBtn', /^Jump to a quarter$/); seen.push(['quarter', s.t, +(d / 4).toFixed(3)]);
  assert.ok(Math.abs(s.t - d / 4) < 0.05, 'the quarter chip lands at a quarter (' + s.t + ')');
  s = await press('#lpTenPctBtn', /^Jump to 10 percent$/); seen.push(['ten', s.t, +(d / 10).toFixed(3)]);
  assert.ok(Math.abs(s.t - d / 10) < 0.05, 'the ten percent chip lands at a tenth (' + s.t + ')');
  s = await press('#lpEndBtn', /^Jump near the end$/); seen.push(['near-end', s.t, +(d - 1).toFixed(3)]);
  assert.ok(Math.abs(s.t - (d - 1)) < 0.05, 'and near-the-end lands a second before it (' + s.t + ' of ' + d + ')');
  assert.deepEqual(errors, []);
  console.log('landings (chip, landed, expected): ' + JSON.stringify(seen) + ' of ' + d);
  console.log('PASS the jump chips land where they landed before: half, a quarter, a tenth and a second before the end, on a file whose length is known normally');
});
