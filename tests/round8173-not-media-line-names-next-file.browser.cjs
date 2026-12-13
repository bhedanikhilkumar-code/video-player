/* Round 8173 (w2): when a picked file's own bytes are not media and a good file is queued behind it, the
   line offers "or Next file" - in English. In Hindi it read "कोई मीडिया फ़ाइल चुनें या Next file दबाएँ." and in
   Gujarati "મીડિયા ફાઇલ પસંદ કરો અથવા Next file દબાવો.", so the one control the line points at was named in
   English while the button beside it says "अगली फ़ाइल" / "આગળની ફાઇલ". Two rows carry it (a file that is not
   media, and an empty file), and both are fixed here because the same advice is the same defect.
   Driven in the app: a text file is picked with a real video behind it, the line is read out of #lpSessionMsg
   after switching language, and the button's own label is read off #lpNext - so a line naming the button in
   words of its own fails too. Hindi and Gujarati are also checked for the English words, which is the defect.
   Not covered: the sibling line used when no file is queued behind it (it names no button), and the reload-
   failed variants. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, bytes }) => {
  const list = [
    { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('this file is not media at all') },
    { name: 'Opening.mp4', mimeType: 'video/mp4', buffer: bytes },
  ];
  const shown = async (lg) => {
    await p.evaluate(async (want) => {
      for (let i = 0; i < 4 && document.documentElement.lang !== want; i++) {
        document.getElementById('langBtn').click();
        await new Promise((r) => setTimeout(r, 500));
      }
    }, lg);
    await p.locator('#lpFile').setInputFiles(list);
    // The app reads the file's first bytes before it can say the file is not media, and the line is
    // rebuilt when the language changes, so the wait is for the line to be in this language, not just
    // present: a wait for "some message" can read the previous language's line and pass.
    await p.waitForFunction((want) => {
      const m = document.getElementById('lpSessionMsg');
      if (!m || !m.textContent.trim()) return false;
      return want === 'hi' ? /[\u0900-\u097F]/.test(m.textContent) && /फ़ाइल/.test(m.textContent)
        : /[\u0A80-\u0AFF]/.test(m.textContent) && /ફાઇલ/.test(m.textContent);
    }, lg, { timeout: 8000 });
    await p.waitForTimeout(300);
    return p.evaluate(() => ({
      lang: document.documentElement.lang,
      label: document.getElementById('lpNext').textContent.trim(),
      msg: document.getElementById('lpSessionMsg').textContent,
    }));
  };

  for (const [lg, name] of [['hi', 'Hindi'], ['gu', 'Gujarati']]) {
    const s = await shown(lg);
    assert.equal(s.lang, lg, 'the page is in ' + name + ': ' + s.lang);
    assert.ok(s.msg.indexOf('Next file') < 0, name + ' line does not name the button in English: ' + JSON.stringify(s.msg));
    assert.ok(s.msg.includes(s.label), name + ' line names the button its own label ' + JSON.stringify(s.label) + ': ' + JSON.stringify(s.msg));
  }
  console.log('Round 8173: the not-media line names the Next file button in the reader\'s language');
});
