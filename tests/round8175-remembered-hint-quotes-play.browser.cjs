/* Round 8175 (w2): the hint beside the remembered-files button said, in Hindi, "रीलोड के बाद चलाएं दबाएं और एक बार
   ऐक्सेस दें." and in Gujarati "રીલોડ પછી ચલાવો દબાવો અને એક વાર ઍક્સેસ આપો." - "चलाएं"/"ચલાવો" (play) glued
   straight onto "press", so the instruction reads "play press" and the reader cannot tell whether "चलाएं" is a
   button name or a verb. The English reads cleanly because "tap" comes before the name. Quoting the word is
   what marks it as the control's name; the word itself is left alone, because the play control the hint points
   at is the video's own, not a chip with a longer label.
   Driven in the app: files are picked so the remembered-files hint exists, the language is switched, and the
   hint is read out of #lpRemHint - the panel repaints itself on a language change, which is what makes the
   read meaningful. Both languages are checked for the quoted name and for the unquoted glue.
   Not covered: the browser's file-access prompt itself, which no test can drive. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick }) => {
  await pick();
  const read = async (lg) => {
    await p.evaluate(async (want) => {
      for (let i = 0; i < 4 && document.documentElement.lang !== want; i++) {
        document.getElementById('langBtn').click();
        await new Promise((r) => setTimeout(r, 500));
      }
    }, lg);
    // The panel repaints itself on a language change, and that repaint lags the switch: a fixed sleep read
    // the English hint back on the first pass and failed on the wrong thing. Wait for the hint to be in this
    // language, so what fails is the words and not the timing.
    await p.waitForFunction((want) => {
      const h = document.getElementById('lpRemHint');
      if (!h || !h.textContent.trim()) return false;
      return want === 'hi' ? /[\u0900-\u097F]/.test(h.textContent) : /[\u0A80-\u0AFF]/.test(h.textContent);
    }, lg, { timeout: 8000 });
    return p.evaluate(() => ({ lang: document.documentElement.lang, hint: document.getElementById('lpRemHint').textContent }));
  };

  for (const [lg, name, quoted, glued] of [
    ['hi', 'Hindi', '"चलाएं"', 'चलाएं दबाएं'],
    ['gu', 'Gujarati', '"ચલાવો"', 'ચલાવો દબાવો'],
  ]) {
    const s = await read(lg);
    assert.equal(s.lang, lg, 'the page is in ' + name + ': ' + s.lang);
    assert.ok(s.hint.length > 10, name + ' hint is on the page: ' + JSON.stringify(s.hint));
    assert.ok(s.hint.includes(quoted), name + ' hint quotes the play control\'s name: ' + JSON.stringify(s.hint));
    assert.ok(s.hint.indexOf(glued) < 0, name + ' hint does not glue the name onto "press": ' + JSON.stringify(s.hint));
  }
  console.log('Round 8175: the remembered-files hint quotes the play control in Hindi and Gujarati');
});
