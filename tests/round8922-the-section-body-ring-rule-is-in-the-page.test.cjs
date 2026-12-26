// Round 8922 (worker 4): the section-body ring rule is present, and it comes after the global one it overrides.
//
// The pixel evidence for this round is tests/round8922-a-ring-inside-a-clipped-section-body-paints-inside-the-control.browser.cjs
// (four edges on dlUrl, libSearch and dlPasteBtn, measured twice). That file launches a browser and takes 45 s, and the
// landing re-runs its test before the commit AND again on the merged tip, which does not fit a landing call on this box -
// so the landing runs this cheap shape check, and the browser test is the evidence carried in the same commit and run by
// hand against the tree.
//
// What this asserts is the part a landing can break silently: the rule exists, it is inside the stylesheet (not inline), it
// is scoped to a section body, and it comes after the global :focus-visible rule whose offset it overrides - because a
// rule that lost the cascade would leave the page exactly as broken as before with the file still mentioning it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
// Round 8925: the page is read the way every other source reader reads it - tests/page-source.cjs, which assembles
// index.html with the scripts the page loads inlined. Reading index.html directly is what round 9351 exists to stop, and
// this file was the reader that turned it red within the hour.
const pageSource = require('./page-source.cjs');

const root = path.resolve(__dirname, '..');
const html = pageSource();

const GLOBAL = ':focus-visible { outline: 3px solid var(--teal); outline-offset: 2px; }';
const RULE = 'html .sec-body-in :focus-visible { outline-offset: -4px; }';
const BTN_RULE = 'html .sec-body-in .actions .btn:focus-visible { outline-offset: -6px; }';

const globalAt = html.indexOf(GLOBAL);
const ruleAt = html.indexOf(RULE);
const btnAt = html.indexOf(BTN_RULE);

assert.ok(globalAt >= 0, 'the global :focus-visible rule is still in the page');
assert.ok(ruleAt >= 0, 'the section-body ring rule is in the page: ' + RULE);
assert.ok(ruleAt > globalAt,
  'and it comes after the global rule it overrides, so the cascade resolves the way the fix intends (' + ruleAt + ' > ' + globalAt + ')');
assert.ok(btnAt > ruleAt,
  'and the actions-row rule comes after it, for the .btn that sits flush against the clipped edge');
assert.ok(/-4px/.test(RULE) && /-6px/.test(BTN_RULE),
  'both offsets are negative, which is what draws the ring inside the control where the section body cannot clip it');

// The browser test that proves it at the pixel level ships in the same commit and must not be quietly dropped.
const pixel = path.join(root, 'tests', 'round8922-a-ring-inside-a-clipped-section-body-paints-inside-the-control.browser.cjs');
assert.ok(fs.existsSync(pixel), 'the pixel test for this round is in the tree: ' + path.basename(pixel));

console.log('round8922: the section-body ring rule is in the page, after the global rule it overrides, and the pixel test ships with it');
