/* Round 13028 (worker 14): the row nothing reads is gone.

   Measured on the landed tree: the TR_MSG row "Inspect saved app" had one reader before round 13014 and none after it, because the
   repair card's check now carries the name the Help row uses. A row no control can reach is copy in three languages that the app no
   longer says, and it is the next person's evidence that the app still says it.

   What makes removing it safe is the sweep, not this guard: if anything still resolved the key, the sentence would come back in
   English in Hindi and Gujarati and tests/round10380-every-bundle-sentence-translates would name it. That sweep is green on main
   after 13019, which is the condition this round was queued on.

   This guard holds the two things the removal itself can break: nothing reads the key, and the control that used to read it still
   carries the check's name - in English, Hindi and Gujarati. */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, errors }) => {
  // 1. The row is gone: in Hindi and Gujarati the app hands the sentence back unchanged instead of translating it. English cannot
  // prove this - T() returns its key there whether a row exists or not - so the evidence is taken in the two languages that translate.
  const read = () => p.evaluate(() => ({
    help: ((document.getElementById('offlineCheckBtn') || {}).textContent || '').trim(),
    card: ((document.getElementById('offlineInspect342') || {}).textContent || '').trim(),
    row: window.T('Inspect saved app'),
  }));
  const en = await read();
  assert.ok(en.help.length > 0, 'the Help row must still name its check: ' + JSON.stringify(en.help));
  assert.equal(en.card, en.help, 'the card\'s check must still carry the name the Help row uses: ' + JSON.stringify([en.card, en.help]));

  const seen = { en: en.help };
  for (const lg of ['hi', 'gu']) {
    await p.locator('#langBtn').click();
    await p.waitForFunction(l => document.documentElement.lang === l, lg, { timeout: 15000 });
    await p.waitForTimeout(200);
    const r = await read();
    assert.equal(r.row, 'Inspect saved app', 'the row must be gone, so T hands the sentence back unchanged in ' + lg + ': ' + JSON.stringify(r.row));
    assert.equal(r.card, r.help, 'and the card\'s check must still carry the same name in ' + lg + ': ' + JSON.stringify([r.card, r.help]));
    assert.ok(r.card.length > 0 && r.card !== 'Inspect saved app', 'the control must say something of its own in ' + lg + ': ' + JSON.stringify(r.card));
    seen[lg] = r.card;
  }
  assert.notEqual(seen.hi, seen.en, 'the name must actually translate, or the equality above proves nothing');
  await p.evaluate(() => { document.getElementById('offlineRepair342').open = true; });
  await p.locator('#offlineRepair342').screenshot({ path: '/downloads/row-gone-run.png' });
  assert.deepEqual(errors, []);
  console.log('PASS row gone | en "' + seen.en + '" | hi "' + seen.hi + '" | gu "' + seen.gu + '"');
});
