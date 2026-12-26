// Round 9891 (worker 17): hiding one chip from the player row said "1 छिपे हुए" - a plural after a single chip.
//
// The Tidy card counts what is hidden with one row for every count ("{n} hidden"), so a count of one read
// "1 छिपे हुए" in Hindi and "1 છુપાયેલા" in Gujarati: a plural noun and verb after a single chip. English "1 hidden"
// is right, which is why the line survived. Round 9200 added window.__vpCountLine so a count line asks for the
// sentence that agrees, and round 9201 changed every count-of-a-set line it found; this is the same fault one row
// along, and the singular is the app's own word for one hidden thing ("रिमाइंडर कल तक छिपा", "ટૅબ છુપાયેલું હોય").
//
// Driven where a person reads it: hide one chip in the card, then a second, and read the card's own status line in
// English, Hindi and Gujarati.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const stat = () => p.evaluate(() => {
    const el = document.getElementById('tidyStat290');
    return el ? el.textContent.trim() : null;
  });
  const hiddenCount = () => p.evaluate(() => {
    const v = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    return Array.isArray(v.tidy290) ? v.tidy290.length : 0;
  });
  const hide = (last) => p.evaluate((last) => {
    const chips = [...document.querySelectorAll('#tidyList290 button')].filter((b) => b.textContent.trim());
    if (!chips.length) return 'no chip';
    const pick = last ? chips[chips.length - 1] : chips[0];
    pick.click();
    return 'clicked ' + pick.textContent.trim().slice(0, 16);
  }, last);
  const setLang = async (lang) => {
    await p.evaluate((lg) => {
      const k = 'vp-prefs.v1';
      const v = JSON.parse(localStorage.getItem(k) || '{}');
      v.lang = lg; v.langPick360 = true; v.lowFxHinted = true;
      delete v.tidy290;
      localStorage.setItem(k, JSON.stringify(v));
    }, lang);
    await boot();
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
    await p.waitForTimeout(500);
  };

  for (const [lang, one, two] of [['en', '1 hidden', '2 hidden'], ['hi', '1 छिपा हुआ', '2 छिपे हुए'], ['gu', '1 છુપાયેલું', '2 છુપાયેલા']]) {
    await setLang(lang);
    assert.ok(/^clicked/.test(await hide(false)), lang + ': the card offers a chip to hide');
    await p.waitForTimeout(400);
    assert.equal(await hiddenCount(), 1, lang + ': one chip is actually hidden');
    assert.equal(await stat(), one, lang + ': one hidden chip reads as one');
    assert.ok(/^clicked/.test(await hide(true)), lang + ': a second chip can be hidden');
    await p.waitForTimeout(400);
    assert.equal(await hiddenCount(), 2, lang + ': two chips are actually hidden');
    assert.equal(await stat(), two, lang + ': two hidden chips keep the plural');
  }

  assert.deepEqual(errors, []);
  console.log('PASS the Tidy card counts one hidden chip as one, in English, Hindi and Gujarati');
}).catch((e) => { console.error(e); process.exitCode = 1; });
