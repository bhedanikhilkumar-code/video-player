// Round 9154: the storage card kept the language it was written in.
//
// Its content is on screen even while its details is closed - the stylesheet shows the hint and the
// rows, and only the summary behaves like a toggle - but the language pass repainted the card only
// when card.open was true. So a reader who switched to Hindi saw the summary in Hindi and the hint
// under it in English, until they happened to toggle the card.
//
// The pin changes the language after the load and reads the words on screen, which is the only way to
// tell a wired translation row from a missing one: T() falls back to English, so a stale line and a
// correct line look the same in English.
// Mutation check: put the card.open condition back and both halves go red on the Hindi page.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const hint = () => p.evaluate(() => (document.getElementById('storageHint298') || {}).textContent || '');
  const firstChip = () => p.evaluate(() => {
    const row = document.querySelector('#storageRows298 .row');
    const chip = row && row.querySelector('button.chip');
    return chip ? { txt: chip.textContent.trim(), aria: chip.getAttribute('aria-label') || '' } : null;
  });
  const deva = (s) => /[\u0900-\u097F]/.test(s || '');

  const before = await hint();
  assert.ok(/^The biggest entries/.test(before), 'the card starts in English: ' + JSON.stringify(before));

  await p.evaluate(() => document.getElementById('langBtn').click());
  await p.waitForTimeout(2500);
  assert.equal(await p.evaluate(() => document.documentElement.lang), 'hi', 'the page is in Hindi');

  const after = await hint();
  assert.ok(deva(after), 'the hint follows the language without touching the card: ' + JSON.stringify(after));
  assert.ok(!/^The biggest entries/.test(after), 'and is no longer the English sentence: ' + JSON.stringify(after));

  const chip = await firstChip();
  assert.ok(chip, 'the card has a row with a chip');
  assert.ok(deva(chip.txt) || !/[A-Za-z]{3,}/.test(chip.txt), 'the row chip follows too: ' + JSON.stringify(chip.txt));
  assert.ok(deva(chip.aria), 'and so does its accessible name: ' + JSON.stringify(chip.aria));

  assert.deepEqual(errors, []);
  console.log('PASS the storage card follows a language switch without being touched, hint and row chips together');
}).catch((e) => { console.error(e); process.exitCode = 1; });
