/* Round 10493 (w2): the lyrics card's hint, and the reason it could not be changed for months.

   The hint said "Load a video first." for a group that stays disabled until words are typed, so with a file playing from
   this device it asked for a video that was already on screen. Changing that one string killed the page: three
   vpWhyCard declarations share the reason key "lyrics-open" - the box and Show on video, Big lyrics, and Auto-scroll -
   so they share one line, and each card's observer rewrites that line from its own sentence. When the three disagree,
   every write is a mutation the other two react to, and the tab dies before DOMContentLoaded without a pageerror.

   This guard reads the line in both states and after a language switch, so the sentence is pinned and so is the fact
   that the page still boots with it. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const line = () => p.evaluate(() => { const l = document.getElementById('why-lyrics-open-ctl-lyrics'); return l ? l.textContent.trim() : null; });
  const SENTENCE = 'Open a video, then type the lyrics.';
  // Round 12991 (w2): the comment above says the sentence is pinned, and only the English one was - the Hindi and
  // Gujarati lines were checked as script ranges, so any sentence in the script passed. Measured: with the Hindi row
  // replaced by a different Devanagari sentence the whole file PASSED. The words are here now, written in the test
  // rather than read back out of the dictionary the page under test also reads.
  const HI_SENTENCE = 'वीडियो खोलें, फिर बोल लिखें.';
  const GU_SENTENCE = 'વિડિયો ખોલો, પછી બોલ લખો.';

  assert.equal(await line(), SENTENCE, 'with nothing loaded the card asks for a video and the words');

  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.locator('#lpVideo').evaluate((v) => v.pause());
  await p.waitForTimeout(800);
  assert.equal(await line(), SENTENCE, 'and with a file playing it does not ask for a video that is already open');

  await p.locator('#langBtn').click();
  await p.waitForFunction(() => document.documentElement.lang === 'hi' && document.querySelector('#langBtn').getAttribute('aria-busy') === 'false', null, { timeout: 15000 });
  await p.waitForTimeout(800);
  const hi = await line();
  assert.equal(hi, HI_SENTENCE, 'the sentence answers in Hindi, word for word: ' + hi);

  await p.locator('#langBtn').click();
  await p.waitForFunction(() => document.documentElement.lang === 'gu' && document.querySelector('#langBtn').getAttribute('aria-busy') === 'false', null, { timeout: 15000 });
  await p.waitForTimeout(800);
  const gu = await line();
  assert.equal(gu, GU_SENTENCE, 'and in Gujarati, word for word: ' + gu);

  assert.deepEqual(errors, []);
  console.log('PASS the lyrics hint reads "' + SENTENCE + '" in both states, and answers in Hindi and Gujarati');
});
