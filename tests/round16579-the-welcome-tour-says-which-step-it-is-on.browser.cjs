// GUARD-BUDGET: 150 s - it boots a fresh profile, answers the language picker and walks the tour's three steps.
// Run: node tests/round16579-the-welcome-tour-says-which-step-it-is-on.browser.cjs
// Round 16579 (w16): the welcome tour is three steps, and the only thing that said which step a person was on was a row of
// dots - decoration with no text at all. Measured on a fresh profile at 390x844: the dialog carried the step's title and
// body and nothing about where in the three it stood. The counter is a line a screen reader reads and the screen does not
// show, and it follows the tour from the first step to the last.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const step = () => p.evaluate(() => {
    const s = document.getElementById('tourStep');
    const ov = document.getElementById('tourOverlay');
    if (!s || !ov) return { missing: true, has: !!s, inDialog: !!(s && ov && ov.contains(s)) };
    const cs = getComputedStyle(s);
    const r = s.getBoundingClientRect();
    return {
      text: (s.textContent || '').trim(),
      inDialog: ov.contains(s),
      // a screen-reader-only line: still in the accessibility tree, not painted over the card
      painted: !(r.width <= 1 && r.height <= 1) && cs.visibility !== 'hidden' && cs.display !== 'none',
      dotsHidden: (document.getElementById('tourDots') || {}).getAttribute ? document.getElementById('tourDots').getAttribute('aria-hidden') : null,
    };
  });

  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => localStorage.clear());
  await boot();
  await p.waitForTimeout(1500);
  const langs = await p.$$('#lp360 button');
  if (langs.length) await langs[0].click();
  await p.waitForFunction(() => !!document.getElementById('tourOverlay'), null, { timeout: 15000 });

  const first = await step();
  assert.ok(!first.missing, 'the tour carries a step line, got ' + JSON.stringify(first));
  assert.ok(first.inDialog, 'and it is inside the dialog, got ' + JSON.stringify(first));
  assert.equal(first.text, '1 / 3', 'it says the first of three steps, got ' + JSON.stringify(first.text));
  assert.equal(first.dotsHidden, 'true', 'the dots are decoration and say so, got ' + JSON.stringify(first.dotsHidden));

  await p.locator('#tourNext').click();
  await p.waitForTimeout(600);
  assert.equal((await step()).text, '2 / 3', 'and it follows the tour to the second step');
  await p.locator('#tourNext').click();
  await p.waitForTimeout(600);
  assert.equal((await step()).text, '3 / 3', 'and to the last step');

  console.log('PASS round16579: the welcome tour says which step it is on, and the dots are decoration');
});
