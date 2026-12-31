/* Round 11280 (w4): the toast after "Don't show again" names the section that actually holds the button that undoes it.

   Turning tips off is permanent on this device, and the only way back is #tipOnBtn. That button lives in the Help section,
   and the toast used to send the reader to Settings, where there is nothing to press - a permanent dismissal whose undo
   cannot be found. The guard reads the toast and reads the section that holds the button out of the DOM, so moving the
   button later fails here instead of making the sentence quietly wrong again.
*/
// GUARD-BUDGET: 90 s - two passes (the harness re-runs at 390 wide with a coarse pointer), ~48 s measured on a loaded box.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.waitForTimeout(1500);

  const where = await p.evaluate(() => {
    const btn = document.getElementById('tipOnBtn');
    if (!btn) return { missing: true };
    const sec = btn.closest('section');
    const h = sec ? sec.querySelector('h2, h1, h3') : null;
    return { sectionId: sec ? sec.id : null, heading: h ? h.textContent.trim() : null };
  });
  assert.equal(where.missing, undefined, 'the button that turns tips back on is in the page');
  assert.ok(where.heading, 'and it sits in a section with a heading: ' + JSON.stringify(where));

  await p.locator('#tipOffBtn').click();
  // Read the app's own note, scoped to #vpToast, and wait for the sentence instead of sleeping
  // 500 ms: the old read asked document.querySelector('.toast, #toast, [role="status"]'), which on
  // this page answers #langSaid (an sr-only region with no text), so the sentence only ever came
  // from a leaf-node sweep of the whole document - the guard passed on any node anywhere.
  const noteText = () => p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  await p.waitForFunction(() => /turn them back on/i.test((document.getElementById('vpToast') || {}).textContent || ''), null, { timeout: 20000 });
  const said = (await noteText()).trim();
  assert.match(said, /turn them back on/i, 'the toast says where the undo is: ' + said);
  assert.ok(said.includes(where.heading),
    'and it names the section that holds the button - "' + where.heading + '" (in #' + where.sectionId + ') - not somewhere else: ' + said);

  // The Hindi and Gujarati sentences were composed from the strings the language table already carries for the section
  // ("मदद और सवाल-जवाब", "મદદ અને પ્રશ્નો-જવાબ") and checked by reading the file; they are NOT driven here, because the
  // page does not switch language from localStorage alone and this guard does not guess at the switch. What is driven is
  // the claim the round is about: the toast names the section that holds the button, read from the DOM in the language the
  // page is actually showing.

  console.log('PASS the tips toast names "' + where.heading + '", which is the section holding #tipOnBtn: ' + said);
});
