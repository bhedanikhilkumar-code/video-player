/* Round 8172 (w2): the line shown when the downloader server cannot be reached ends, in Gujarati, with
   "ફ્રી સર્વર સૂયો હોઈ શકે" - "સૂયો" is not a Gujarati word; "asleep" is "સૂતો". Hindi says "सोया" and English
   says "asleep", so only the Gujarati reader met a non-word, in the one line that tells them why the free
   server did not answer and that waiting a minute may fix it.
   Driven on the real path: a playlist link is typed and Add playlist to queue is pressed, the request fails
   (the test harness aborts every non-local request), and the line is read out of #plStatus after switching
   language. Each language is checked for its own word for asleep, so an untranslated line cannot pass.
   Not covered: the server's own behaviour when it is awake, and the other line this key is used in. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p }) => {
  const shown = async (lg) => p.evaluate(async (want) => {
    for (let i = 0; i < 4 && document.documentElement.lang !== want; i++) {
      document.getElementById('langBtn').click();
      await new Promise((r) => setTimeout(r, 500));
    }
    document.getElementById('linkInput').value = 'https://www.youtube.com/playlist?list=PL1234567890abcdef';
    document.getElementById('plBtn').click();
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 250));
      const t = document.getElementById('plStatus').textContent;
      if (t && t.indexOf('Reading the playlist') < 0) return { lang: document.documentElement.lang, status: t };
    }
    return { lang: document.documentElement.lang, status: document.getElementById('plStatus').textContent };
  }, lg);

  const words = { en: /asleep/, hi: /सोया/, gu: /સૂતો/ };
  for (const [lg, script, name] of [['en', /[A-Za-z]/, 'English'], ['hi', /[\u0900-\u097F]/, 'Hindi'], ['gu', /[\u0A80-\u0AFF]/, 'Gujarati']]) {
    const s = await shown(lg);
    assert.equal(s.lang, lg, 'the page is in ' + name + ': ' + s.lang);
    assert.match(s.status, /server|સર્વર|सर्वर/, name + ' status line is the server line: ' + JSON.stringify(s.status));
    assert.match(s.status, script, name + ' line is in its own script: ' + JSON.stringify(s.status));
    assert.match(s.status, words[lg], name + ' line says the server may be asleep: ' + JSON.stringify(s.status));
    assert.ok(s.status.indexOf('સૂયો') < 0, name + ' line does not use the non-word સૂયો: ' + JSON.stringify(s.status));
  }
  console.log('Round 8172: the server-down line says the server may be asleep, in a real Gujarati word, in all three languages');
});
