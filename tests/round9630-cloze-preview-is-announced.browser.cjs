// Round 9630 (w2): the cloze preview appeared with no announcement for a screen reader user.
//
// Pressing Preview fills the box under the card with the question and answer. Sighted, that is the whole answer; with a
// screen reader there was nothing to hear, because the box was not a live region. It is one now, polite, which is the
// pattern this deck already uses for the sentence a person builds (the word order lab's built line, round 43559) and the
// same level the app's status lines use through role="status".
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 320, height: 900 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
  const box = () => p.evaluate(() => {
    const b = document.getElementById('czPreviewBox262');
    return { live: b.getAttribute('aria-live'), text: (b.textContent || '').trim(), h: Math.round(b.getBoundingClientRect().height) };
  });
  const before = await box();
  assert.equal(before.live, 'polite', 'the preview box is a polite live region');
  assert.equal(before.text, '', 'and starts empty, so nothing stale is announced');

  await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9618-good-cues.vtt'));
  await p.waitForTimeout(900);
  await p.fill('#czPhrase262', 'one');
  await p.evaluate(() => document.getElementById('czPreview262').click());
  await p.waitForTimeout(600);
  const after = await box();
  assert.ok(after.text.indexOf('____') >= 0, 'the preview fills the live region with the blank ("' + after.text + '")');
  assert.ok(after.h > 0, 'and the region has height, so a change of content is a change a reader can hear');

  // The card is not restructured around it: the same button still clears it.
  await p.fill('#czPhrase262', '');
  await p.evaluate(() => document.getElementById('czPreview262').click());
  await p.waitForTimeout(400);
  const cleared = await box();
  assert.equal(cleared.text, '', 'a refused preview empties the region again');
  assert.deepEqual(errors, []);
  console.log('PASS the cloze preview is a polite live region');
}).catch((e) => { console.error(e); process.exitCode = 1; });
