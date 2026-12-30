/* Round 10470 (w2): the notes card tells a person to load a video while a video is playing.

   The card's sentence is chosen from the saved-video id alone, and that id is set only when a video is opened from the
   library. A file opened from this device is a loaded video - it plays, it has a length, it is on screen - but the card
   kept saying "Load a video first, then write a note." Measured before this round in three states: at boot, after a
   library row was asked for, and with a local file open and playing. All three read the same sentence.

   This guard measures the two states that must not read alike: nothing loaded, and a device file open. It does not
   claim the box can be written in - the box stays disabled in both, and that is named in the note rather than implied.

   What it cannot see: a saved video opened from the library, which is the third state and needs a library this guard
   does not seed. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const box = () => p.locator('#noteBox').evaluate((b) => ({ disabled: b.disabled, placeholder: b.placeholder }));
  const LOADED = 'Load a video first, then write a note.';
  const FILE = 'Notes are for saved videos, not for a file opened from this device.';

  const atBoot = await box();
  assert.equal(atBoot.placeholder, LOADED, 'with nothing loaded the card asks for a video, and that is true');
  assert.equal(atBoot.disabled, true, 'with nothing loaded the box is shut');

  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.locator('#lpVideo').evaluate((v) => v.pause());
  await p.waitForTimeout(600);

  const withFile = await box();
  assert.equal(withFile.placeholder, FILE, 'a loaded file is a loaded video, and the sentence must not say otherwise');
  assert.equal(withFile.disabled, true, 'this round is the sentence: the box is still shut, and the note says so');

  // The sentence is a sentence the app makes, so it has to answer in the languages the app offers. Measured the way a
  // person switches: the language button, then the card as it is on screen.
  for (const lg of ['hi', 'gu']) {
    await p.locator('#langBtn').click();
    await p.waitForFunction(l => document.documentElement.lang === l && document.querySelector('#langBtn').getAttribute('aria-busy') === 'false', lg, { timeout: 15000 });
    await p.waitForTimeout(500);
    const said = (await box()).placeholder;
    assert.notEqual(said, FILE, 'with a file open the card answers in ' + lg);
    assert.ok(/[\u0900-\u097F\u0A80-\u0AFF]/.test(said), 'the ' + lg + ' answer is written in its own script, got "' + said + '"');
  }
  const sentinel = 'w2 sentinel - no row carries this sentence';
  assert.equal(await p.evaluate((k) => window.T(k), sentinel), sentinel, 'the check would pass an untranslated sentence if T answered anything but its key');
  assert.deepEqual(errors, []);
  console.log('PASS nothing loaded reads "' + LOADED + '" and a file open reads "' + FILE + '"');
});
