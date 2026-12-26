// Round 9506 (w2): the sweep for Latin words inside Hindi and Gujarati sentences, done by shape rather than by list.
//
// Round 9505 fixed the word "Music" in sixteen strings. This asks the same question of every other Latin word in the
// app's translations, with one rule: a Latin word stays only if the app has no word of its own for that thing anywhere.
// Two did not survive it -
//
//   Sound   the app calls that section आवाज़ / અવાજ (303 strings use it), yet two messages said "Sound में बढ़ाएं".
//   Apply   the app's own word is लागू करें / લાગુ કરો (32 uses), yet six timestamp messages said "Apply चुनें".
//
// Everything else the sweep found stays Latin on purpose: RMS, dBFS, PNG, NaN, Jensen-Shannon, WAV, LUFS, CRC-32,
// Jensen, Wasserstein, IEEE-754 and the rest are technical names with no Hindi word in the app or anywhere else;
// {name}, {size}, {total} are placeholders; .srt, .vtt, .json, has:moment, is:rated, utm= are file names and search
// operators; "Study" and "Chorus" are example values a person types; "English" is the language's name in its own
// script. Those are left alone and noted here rather than translated into something a person would not recognise.
const assert = require('node:assert/strict');

// The English strings, so the test asks the app the same way the app asks itself.
const SOUND = [
  'App volume is zero. Raise it in Sound.',
  'The YouTube player reports muted. Unmute it in Sound.',
];
const APPLY = [
  'Draft duration centered on the remembered range. Choose Apply to change the selection.',
  'Draft duration centered on the selected range. Choose Apply to change the selection.',
  'Draft duration changed around its midpoint. Choose Apply to change the selection.',
];

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  for (const [lang, sound, apply] of [['hi', 'आवाज़', 'लागू करें'], ['gu', 'અવાજ', 'લાગુ કરો']]) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(400);
    const got = await p.evaluate((keys) => keys.map((k) => (typeof window.T === 'function' ? window.T(k) : k)), [...SOUND, ...APPLY]);
    for (let i = 0; i < SOUND.length; i++) {
      // The disagreement this round is about: the English word sat inside the sentence.
      assert.ok(!/\bSound\b/.test(got[i]), lang + ': the sound message uses the app\'s own word (' + got[i] + ')');
      assert.ok(got[i].indexOf(sound) >= 0, lang + ': it says "' + sound + '" (' + got[i] + ')');
    }
    for (let i = SOUND.length; i < got.length; i++) {
      assert.ok(!/\bApply\b/.test(got[i]), lang + ': the timestamp message uses the app\'s own word (' + got[i] + ')');
      assert.ok(got[i].indexOf(apply) >= 0, lang + ': it says "' + apply + '" (' + got[i] + ')');
    }
  }
  // English is untouched.
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'en'; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(300);
  const en = await p.evaluate((k) => window.T(k), SOUND[0]);
  assert.ok(/Sound/.test(en), 'the English message still says Sound (' + en + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the sweep: Sound and Apply now use the app\'s own words in Hindi and Gujarati, and English is unchanged');
}).catch((e) => { console.error(e); process.exitCode = 1; });
