// GUARD-BUDGET: 150 s - it boots a fresh profile, answers the language picker and reads the tour dialog's description.
// Run: node tests/round16461-the-welcome-tour-says-its-step.browser.cjs
// Round 16461 (w16): the welcome tour is a modal dialog named by its title alone, so the step it shows - "Paste a video
// link above and tap Load video..." - was not part of what a reader said when focus entered the tour: a person heard
// "Welcome to Video Player!" and then the Next button, never the instruction. The step is the dialog's description now,
// and the guard holds the description against the step on screen, in both the first step and the one after Next.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dialog = () => p.evaluate(() => {
    const ov = document.getElementById('tourOverlay');
    if (!ov) return null;
    const by = ov.getAttribute('aria-describedby');
    const el = by ? document.getElementById(by) : null;
    return {
      role: ov.getAttribute('role'),
      label: ov.getAttribute('aria-labelledby'),
      describedby: by,
      description: el ? (el.textContent || '').trim().replace(/\s+/g, ' ') : null,
      step: ((document.getElementById('tourBody') || {}).textContent || '').trim().replace(/\s+/g, ' '),
      title: ((document.getElementById('tourTitle') || {}).textContent || '').trim(),
    };
  });

  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => localStorage.clear());
  await boot();
  await p.waitForTimeout(1500);

  // first visit: the language picker comes first, then the tour opens behind it
  const langs = await p.$$('#lp360 button');
  if (langs.length) await langs[0].click();
  await p.waitForFunction(() => !!document.getElementById('tourOverlay'), null, { timeout: 15000 });

  const first = await dialog();
  assert.ok(first, 'the tour is open on a first visit');
  assert.equal(first.role, 'dialog', 'the tour is a dialog, got ' + JSON.stringify(first));
  assert.ok(first.title, 'the dialog has a title, got ' + JSON.stringify(first));
  assert.ok(first.describedby, 'the dialog names its description, got ' + JSON.stringify(first));
  assert.ok(first.description && first.description.length > 10, 'and the description is the step, got ' + JSON.stringify(first.description));
  assert.equal(first.description, first.step, 'the description is the step on screen, got ' + JSON.stringify([first.description, first.step]));

  // and it follows the tour to the next step
  await p.locator('#tourNext').click();
  await p.waitForTimeout(700);
  const second = await dialog();
  assert.ok(second && second.description === second.step, 'the description follows the next step, got ' + JSON.stringify(second));

  console.log('PASS round16461: the welcome tour describes the step it shows, not only its title');
});
