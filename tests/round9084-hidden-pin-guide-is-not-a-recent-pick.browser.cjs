// Round 9084: visiting the Simple mode switch is not a pick of the hidden command.
// Round 16800 (w14): index.html's Label-in-Name pass puts a control's visible words in front of its aria-label, so an
// accessible name anchored with ^ matches only while the button carries no label - a guard that passes today and races
// red tomorrow. The match is anchored at the end (or not anchored) so both shapes answer.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // Round 9125: 'act:backTop' was the back-to-top row's key until the row became 'act:toTop', and a recent that
  // resolves to no row is dropped on read by design (round 8408) - so the fixture, not the app, was the failure.
  const recents = ['act:themeBtn', 'act:langBtn', 'act:toTop', 'act:secAllBtn', 'act:cinemaBtn'];
  await p.evaluate(recents => {
    const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1'));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ ...prefs, simpleMode: true }));
    localStorage.setItem('vp-pal-pins.v1', JSON.stringify(['feat:#pcSaved509']));
    localStorage.setItem('vp-pal-recent.v1', JSON.stringify(recents));
  }, recents);
  await boot();
  await p.locator('#palBtn').click();
  // Every seeded pick has to resolve to a row, or this test is measuring the drop rule instead of the pin's focus:
  // a key that no longer exists fails here, by name, instead of as a store that came back one shorter.
  const unresolved = await p.evaluate((keys) => {
    const have = new Set([...document.querySelectorAll('.vp-pal-item')].map((x) => x.getAttribute('data-key')));
    return keys.filter((k) => !have.has(k));
  }, recents);
  assert.deepEqual(unresolved, [], 'every seeded recent still names a row (' + JSON.stringify(unresolved) + ')');
  await p.getByRole('group', { name: 'Pinned', exact: true }).getByRole('option', { name: /Saved cues for this file/ }).click();
  assert.equal(await p.evaluate(() => document.activeElement.id), 'simpleModeBtn');
  assert.equal(await p.locator('html').evaluate(el => el.classList.contains('simple-mode')), true);
  assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('vp-pal-recent.v1'))), recents);
  console.log('PASS a hidden pin leads to its switch without displacing a recent action');
}).catch(e => { console.error(e); process.exitCode = 1; });
