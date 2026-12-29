// Round 9473 (w2): the Hindi label on the voice pitch chips read "ड़ैस्विक", which is not a word in Hindi - a
// reader looking for the plain, unprocessed voice got nonsense where the chip should say "natural". The app
// already has the right word: the hint under the same row says "कुदरती या क्लासिक तेज़ आवाज़", so the chip now
// uses that same word instead of a new one. The Gujarati "કુદરતી" was correct and is unchanged.
//
// The neighbours in that table were checked and are sound: "Chipmunk" is transliterated as "चिपमंक", the row
// label "Voice pitch" is "आवाज़ का पिच", and the hint was already right. Only the one entry was broken.
//
// The same round fixes what round 9472 got wrong on this row: #lpPitchChips was already a group named by
// #lpPitchLab, and 9472 named the row around it as well, so a screen reader would say "Voice pitch, Voice
// pitch" before the chips. The choice set is now named exactly once.
const path = require('node:path'); // Round 9453: fixture paths are built from this directory
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const seen = [];
  const WORDS = { en: 'Natural', hi: '\u0915\u0941\u0926\u0930\u0924\u0940', gu: '\u0A95\u0AC1\u0AA6\u0AB0\u0AA4\u0AC0' };
  for (const lang of ['en', 'hi', 'gu']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.locator('#lpFile').setInputFiles(path.resolve(__dirname, 'round9192-dark-frame.mp4'));
    await p.waitForFunction(() => lpVideo.readyState >= 2);
    await p.waitForTimeout(600);

    const got = await p.evaluate(() => {
      const chip = document.querySelector('#lpPitchChips .chip[data-value="natural"]');
      const row = document.getElementById('lpPitchRow');
      const chips = document.getElementById('lpPitchChips');
      const lab = document.getElementById('lpPitchLab');
      const lb = chips ? chips.getAttribute('aria-labelledby') : null;
      return { text: chip ? chip.textContent.trim() : null, hint: document.getElementById('lpPitchHint').textContent,
        rowRole: row ? row.getAttribute('role') : null,
        chipsRole: chips ? chips.getAttribute('role') : null, chipsLabelledBy: lb,
        chipsName: lb && document.getElementById(lb) ? document.getElementById(lb).textContent.trim() : null,
        pressed: [...document.querySelectorAll('#lpPitchChips .chip')].filter((b) => b.getAttribute('aria-pressed') === 'true').length };
    });

    assert.equal(got.text, WORDS[lang], lang + ': the natural chip reads its own word (' + got.text + ')');
    assert.ok(!/\u095C\u0948\u0938\u094D\u0935\u093F\u0915/.test(got.text), lang + ': the chip no longer reads the broken word');
    if (lang === 'hi') assert.ok(got.hint.includes('\u0915\u0941\u0926\u0930\u0924\u0940'), 'hi: the chip uses the same word as the hint under it');
    seen.push({ lang, got });
  }

  // Named once, not twice - checked once, on English, because the structure is the same in every language.
  const en = seen.filter((x) => x.lang === 'en')[0].got;
  assert.equal(en.rowRole, null, 'en: the pitch row is not a second group around a group (' + en.rowRole + ')');
  assert.equal(en.chipsRole, 'group', 'en: the pitch chips are the group');
  assert.equal(en.chipsLabelledBy, 'lpPitchLab', 'en: the chips point at the row label (' + en.chipsLabelledBy + ')');
  assert.equal(en.chipsName, 'Voice pitch', 'en: the group name is the row label (' + en.chipsName + ')');
  assert.equal(en.pressed, 1, 'en: exactly one pitch chip is chosen (' + en.pressed + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the natural voice pitch chip reads a real Hindi word, and the pitch choice set is named once');
}).catch((e) => { console.error(e); process.exitCode = 1; });
