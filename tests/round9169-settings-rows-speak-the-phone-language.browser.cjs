// Round 9169: the finder's settings rows read in the phone's language.
//
// Round 9166 gave the help panel's settings a finder row each, and the row's title is the label the
// control already shows. That label is translated through the selector-keyed table, which T() does not
// read - so on a Hindi or Gujarati phone nine of those rows listed in English, in the middle of a
// translated list. The expected text here is the app's own translation, the one the control shows.
//
// The language is set in storage and the page reloaded between languages: cycling the button in place
// leaves the palette mid-cycle, which is how the first attempt at this pin went wrong.
const assert = require('node:assert/strict');

// [title, the words a person types, the Hindi the row must show, the Gujarati it must show]
const ROWS = [
  ["Larger text", "larger text", "बड़ा अक्षर", "મોટું અક્ષર"],
  ["High contrast (solid colors, strong borders)", "high contrast", "हाई कंट्रास्ट (सादे रंग, मजबूत बॉर्डर)", "હાઈ કોન્ટ્રાસ્ટ (સાદા રંગો, મજબૂત બોર્ડર)"],
  ["Low-end mode (lighter effects for slow phones)", "slow phone", "लो-एंड मोड (धीमे फ़ोन के लिए हल्के इफ़ेक्ट)", "લો-એન્ડ મોડ (ધીમા ફોન માટે હળવા ઇફેક્ટ)"],
  ["Resume when I come back", "resume when i come back", "वापस आने पर फिर चलाएं", "પાછો આવું ત્યારે ફરી ચલાવો"],
  ["Moving background (slow drifting colours)", "moving background", "चलती पृष्ठभूमि (धीरे बहते रंग)", "ચાલતી પૃષ્ઠભૂમિ (ધીમે વહેતાં રંગો)"],
  ["Reset to default", "reset to default", "डिफ़ॉल्ट पर रीसेट करें", "ડિફોલ્ટ પર રીસેટ કરો"],
  ["Problem report preview", "problem report preview", "समस्या रिपोर्ट का पूर्वावलोकन", "આ ભરવા રિપોર્ટ કૉપી કે ઈમેલથી મોકલો દબાવો, પછી શું થયું તે લખો."],
  ["Send by email", "send by email", "ईमेल से भेजें", "ઈમેલથી મોકલો"],
  ["Copy report", "copy report", "रिपोर्ट कॉपी", "રિપોર્ટ કોપી કરો"],
];

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();

  async function setLang(lang, nextLabel) {
    await p.evaluate((l) => {
      const k = 'vp-prefs.v1';
      let prefs = {};
      try { prefs = JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { prefs = {}; }
      prefs.lang = l;
      localStorage.setItem(k, JSON.stringify(prefs));
    }, lang);
    await p.reload({ waitUntil: 'load' });
    await p.waitForTimeout(700);
    return await p.evaluate(() => (document.getElementById('langBtn') || {}).textContent || '');
  }

  for (const [lang, nextLabel, which] of [['hi', 'ગુજરાતી', 2], ['gu', 'EN', 3]]) {
    const shown = await setLang(lang, nextLabel);
    assert.equal(shown.trim(), nextLabel, 'the app is in ' + lang);
    const wrong = [];
    for (const row of ROWS) {
      const query = row[1], want = row[which];
      await p.keyboard.down('Control');
      await p.keyboard.press('KeyK');
      await p.keyboard.up('Control');
      await p.waitForSelector('#vpPalIn', { timeout: 4000 });
      await p.fill('#vpPalIn', query);
      await p.waitForTimeout(200);
      const texts = await p.evaluate(() => Array.from(document.querySelectorAll('#vpPalList button, #vpPalList [role="option"], #vpPalList li')).map((r) => (r.textContent || '').replace(/\s+/g, ' ').trim()));
      await p.keyboard.press('Escape');
      await p.waitForTimeout(120);
      if (!texts.some((t) => t.indexOf(want) === 0)) wrong.push(row[0] + ' (wanted "' + want + '", got ' + JSON.stringify(texts.slice(0, 3)) + ')');
    }
    assert.deepEqual(wrong, [], 'every settings row reads in ' + lang + ': ' + wrong.join(' | '));
  }

  assert.deepEqual(errors, []);
  console.log('PASS the finder rows for the help panel read in Hindi and in Gujarati');
}).catch((e) => { console.error(e); process.exitCode = 1; });
