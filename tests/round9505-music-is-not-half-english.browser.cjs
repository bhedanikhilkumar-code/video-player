// Round 9505 (w2): sixteen lines about Music mode kept the English word inside Hindi and Gujarati sentences.
//
// Walking the app in Hindi, the music controls read "कतार को Music में सेव करें" and "अपनी मौजूदा कतार को एक बार Music
// के रूप में सेव करें. म्यूज़िक चलाएं उस सेव लिस्ट को Music मोड में चलाता है." - the same sentence using म्यूज़िक in one
// clause and Music in the next, and the rest of the app already calls it म्यूज़िक (the section link reads "म्यूज़िक मोड").
// A reader on a Hindi page has to switch scripts mid-sentence to know the two are the same thing.
//
// Sixteen strings held it: the save button, its hint, the empty and saved notes, the confirm line, and the play-music
// chip. All of them now use the app's own word, म्यूज़िक and મ્યુઝિક, and the English strings are untouched.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  for (const [lang, word] of [['hi', 'म्यूज़िक'], ['gu', 'મ્યુઝિક']]) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(600);
    const st = await p.evaluate(() => {
      const btn = document.getElementById('saveMusicBtn');
      const hint = document.querySelector('#library .music-controls + p.hint');
      const nav = [...document.querySelectorAll('.feat-nav a')].find((a) => /music/i.test(a.getAttribute('href') || ''));
      return {
        btn: btn ? btn.textContent.replace(/\s+/g, ' ').trim() : '',
        hint: hint ? hint.textContent.replace(/\s+/g, ' ').trim() : '',
        nav: nav ? nav.textContent.replace(/\s+/g, ' ').trim() : '',
      };
    });
    assert.ok(st.btn && st.hint, lang + ': the music controls are on the page');
    // The disagreement this round is about: the English word sat inside the translated sentence.
    assert.ok(!/Music/.test(st.btn), lang + ': the save button uses the app\'s own word (' + st.btn + ')');
    assert.ok(!/Music/.test(st.hint), lang + ': and so does its hint (' + st.hint + ')');
    assert.ok(st.btn.indexOf(word) >= 0, lang + ': the save button says "' + word + '" (' + st.btn + ')');
    assert.ok(st.hint.indexOf(word) >= 0, lang + ': the hint says "' + word + '" (' + st.hint + ')');
    assert.ok(st.nav.indexOf(word) >= 0, lang + ': the section link already used it, and still does (' + st.nav + ')');
  }
  // The English keeps its own word.
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'en'; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(400);
  const en = await p.evaluate(() => (document.getElementById('saveMusicBtn') || {}).textContent.replace(/\s+/g, ' ').trim());
  assert.ok(/Music/.test(en), 'the English button still says Music (' + en + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the music controls use the app\'s own word in Hindi and Gujarati, and keep Music in English');
}).catch((e) => { console.error(e); process.exitCode = 1; });
