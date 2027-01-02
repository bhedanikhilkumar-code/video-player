// Round 9151: the storage card counted one leftover kind as "1 more kinds".
//
// The line under the biggest-items list says how many stores the card is not showing. Round 7662 fixed
// exactly this sentence on the restore line ("One more kind of saved data restored."), and the card's
// version, written later in round 7668, never got the same treatment - so a device holding six stores
// read "and 1 more kinds of saved data".
//
// The pin drives both sides of the branch and then reads the singular line in Hindi, because English is
// what T() falls back to: a missing row would look correct in English and be untranslated on the page.
// Mutation check: drop the singular branch and the first assertion goes red with "1 more kinds".
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const read = () => p.evaluate(() => {
    const keys = Object.keys(localStorage).filter((k) => k.indexOf('vp-') === 0);
    const el = document.getElementById('storMore7668');
    return { count: keys.length, text: el ? el.textContent : null };
  });
  const seed = (n) => p.evaluate((count) => {
    Object.keys(localStorage).filter((k) => k.indexOf('vp-') === 0).forEach((k) => localStorage.removeItem(k));
    for (let i = 0; i < count; i++) localStorage.setItem('vp-probe9151-' + i + '.v1', 'x'.repeat(40 * (i + 1)));
  }, n);
  // open it once, then re-measure through the panel's own refresh hook so each seed is what the
  // card is reading (a second click would close it, and paint() returns early while it is hidden)
  const open = async () => {
    await p.evaluate(() => {
      const panel = document.getElementById('storChkPanel');
      if (!panel || panel.hidden) document.getElementById('storChkBtn').click();
      document.dispatchEvent(new Event('vp-lib-change'));
    });
    await p.waitForTimeout(400);
  };

  // nine stores: five rows and four kinds left over
  await seed(9);
  await open();
  let st = await read();
  assert.equal(st.count, 9, 'nine stores are on the device');
  assert.match(st.text, /Show 4 more kinds of saved data/, 'the plural still counts what it hides: ' + JSON.stringify(st.text));

  // six stores: five rows and one kind left over
  await seed(6);
  await open();
  st = await read();
  assert.equal(st.count, 6, 'six stores are on the device');
  assert.ok(st.text, 'the leftover line is on screen: ' + JSON.stringify(st.text));
  assert.match(st.text, /Show one more kind of saved data/, 'one leftover kind is singular: ' + JSON.stringify(st.text));
  assert.ok(!/1 more kinds/.test(st.text), 'and never "1 more kinds": ' + JSON.stringify(st.text));

  // the same line in Hindi, so a missing translation cannot pass as correct English
  await p.evaluate(() => document.getElementById('langBtn').click());
  await p.waitForTimeout(700);
  st = await read();
  assert.ok(/[\u0900-\u097F]/.test(st.text || ''), 'the singular line is translated, not left in English: ' + JSON.stringify(st.text));

  assert.deepEqual(errors, []);
  console.log('PASS the storage card says "and one more kind of saved data" for one, and counts the rest');
}).catch((e) => { console.error(e); process.exitCode = 1; });
