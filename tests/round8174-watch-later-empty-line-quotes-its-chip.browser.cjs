/* Round 8174 (w2): the empty Watch later list said, in Hindi, "कोई वीडियो खोलें और बाद में देखें दबाएं." and in
   Gujarati "વીડિયો ખોલો અને પછી જુઓ દબાવો." - the chip's own words ("बाद में देखें" / "પછી જુઓ", "watch later")
   glued straight onto "press", so the line reads "watch later press". The English reads cleanly because "tap"
   comes before the name. The name is the chip's: #infoLaterBtn is labelled "🕒 Watch later" in English and
   carries the same words in both languages, so the line quotes the chip's words (without its icon) rather than
   translating the name a second time.
   Driven in the app: Copy list is pressed with nothing saved, the line is read out of #libError after
   switching language, and the words are taken off #infoLaterBtn with its leading icon stripped - so a line
   that names the chip differently from the chip fails too. The wait is for the line to be in that language,
   not merely present, because a wait for "some message" can read the previous language's line.
   Not covered: the other places this same key is shown (the library's own empty state and the queue panel's
   later list), which use the same row. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p }) => {
  const shown = async (lg) => {
    await p.evaluate(async (want) => {
      for (let i = 0; i < 4 && document.documentElement.lang !== want; i++) {
        document.getElementById('langBtn').click();
        await new Promise((r) => setTimeout(r, 500));
      }
    }, lg);
    const words = await p.evaluate(() => document.getElementById('infoLaterBtn').textContent.replace(/^[^\p{L}]+/u, '').trim());
    await p.evaluate(() => document.getElementById('laterCopyBtn').click());
    await p.waitForFunction((want) => {
      const e = document.getElementById('libError');
      if (!e || !e.textContent.trim()) return false;
      return want === 'hi' ? /[\u0900-\u097F]/.test(e.textContent) && /दबाएं/.test(e.textContent)
        : /[\u0A80-\u0AFF]/.test(e.textContent) && /દબાવો/.test(e.textContent);
    }, lg, { timeout: 8000 });
    return p.evaluate(() => ({ lang: document.documentElement.lang, msg: document.getElementById('libError').textContent })).then((s) => Object.assign(s, { words }));
  };

  for (const [lg, name] of [['hi', 'Hindi'], ['gu', 'Gujarati']]) {
    const s = await shown(lg);
    assert.equal(s.lang, lg, 'the page is in ' + name + ': ' + s.lang);
    assert.ok(s.msg.includes('"' + s.words + '"'), name + ' line quotes the chip\'s own words ' + JSON.stringify(s.words) + ', so the name does not read as a second verb: ' + JSON.stringify(s.msg));
  }
  console.log('Round 8174: the empty Watch later line quotes its chip in Hindi and Gujarati');
});
