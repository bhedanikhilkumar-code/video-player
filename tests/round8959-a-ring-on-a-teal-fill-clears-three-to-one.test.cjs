// Round 8959 (worker 4): a focus ring that is drawn but not visible is worse than one that is missing, because every automated
// check that looks for a ring finds it.
//
// Measured with the census at 390 coarse on the tip before this round: loadBtn, musicModeBtn and dlInfoBtn all paint
// rgb(58,138,119) on their own fill rgb(50,119,102), which is 1.29:1. The difference test that found their "edges" was reading
// the control's shadow: the outline's pixels do change, by less than its threshold. So the failing-first line here is the contrast
// number, not a screenshot - the ring was always there, and it was never visible.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const IDS = ['loadBtn', 'musicModeBtn', 'dlInfoBtn'];
const PY = `
import json, sys
sys.path.insert(0, 'scripts')
import importlib.util
spec = importlib.util.spec_from_file_location('page_source', 'scripts/page-source.cjs') if False else (None, None)
`;
// The rule is read from the page the app serves, through page-source.cjs, so this test cannot pass on a copy of index.html that
// the page no longer uses.
const page = require('./page-source.cjs')();
let failed = 0;
const check = (name, fn) => {
  try { fn(); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); }
};

function lum(hex) {
  const v = hex.replace('#', '').match(/../g).map((h) => parseInt(h, 16) / 255);
  const f = (c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const [r, g, b] = v.map(f);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a, b) {
  const la = lum(a), lb = lum(b), hi = Math.max(la, lb), lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

check('the three teal-filled controls draw their ring in a colour that clears 3:1 on that fill', () => {
  // the fill is rgb(50,119,102); the ring before this round was the teal, 1.29:1
  assert.ok(ratio('#ffffff', '#327766') >= 3.0, 'white is ' + ratio('#ffffff', '#327766').toFixed(2) + ':1 on the fill');
  assert.ok(ratio('#3a8a77', '#327766') < 3.0, 'the old teal ring is ' + ratio('#3a8a77', '#327766').toFixed(2) + ':1, which is why this round exists');
  for (const id of IDS) {
    // the rule is one declaration list with three selectors, so the id has to appear in a selector list whose block sets
    // outline-color: the brace is after the last selector, not after this one.
    const block = page.split('\n').find((l) => l.includes('#' + id + ':focus-visible') && l.includes('outline-color: #fff'));
    assert.ok(block, 'no outline-color rule naming ' + id + ' in the page the app serves');
  }
});

check('the rule is scoped to the three ids, not to every .btn in a section body', () => {
  const line = page.split('\n').find((l) => /#loadBtn:focus-visible/.test(l)) || '';
  assert.ok(!/\.btn:focus-visible\s*\{[^}]*outline-color/.test(line), 'the colour rule went onto every .btn: ' + line.trim());
});

if (failed) { console.log(failed + ' check(s) failed'); process.exit(1); }
console.log('all checks passed');
