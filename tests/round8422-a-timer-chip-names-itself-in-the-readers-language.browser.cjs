// The countdown timer's minute chips built their accessible name as "Start a" + number + "minute timer",
// a prefix glued in front of a translated suffix. In Hindi and Gujarati the verb belongs at the end, so a
// Hindi reader heard "Start a 5-मिनट का टाइमर शुरू करें" - an English prefix in front of a Hindi sentence.
// Worse, the "Start a" row was stored as ["", ""], so the prefix was blank and the guard beside it could
// never fire. The name is one translatable sentence with the number passed in now, so each language owns
// its own word order. Round 8422.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const labels = async (lang) => {
    await p.evaluate((l) => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l })), lang);
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(500);
    return p.evaluate(() => [...document.querySelectorAll('#tmChips418 .chip')].map((c) => ({ min: c.textContent.trim(), name: c.getAttribute('aria-label') })));
  };

  const en = await labels('en');
  assert.ok(en.length >= 3, 'the timer chips are on the page (' + en.length + ')');
  en.forEach((c) => assert.equal(c.name, 'Start a ' + parseInt(c.min, 10) + '-minute timer', 'the English name reads as a sentence: ' + JSON.stringify(c)));

  const hi = await labels('hi');
  hi.forEach((c) => {
    const n = parseInt(c.min, 10);
    assert.equal(c.name, n + ' मिनट का टाइमर शुरू करें', 'the Hindi name is one Hindi sentence with the number in it: ' + JSON.stringify(c));
    assert.doesNotMatch(c.name, /^\s/, 'and does not start with a blank: ' + JSON.stringify(c.name));
    assert.doesNotMatch(c.name, /[A-Za-z]{2,}/, 'and holds no English word: ' + JSON.stringify(c.name));
  });

  const gu = await labels('gu');
  gu.forEach((c) => {
    const n = parseInt(c.min, 10);
    assert.equal(c.name, n + ' મિનિટનો ટાઈમર શરૂ કરો', 'the Gujarati name is one Gujarati sentence with the number in it: ' + JSON.stringify(c));
    assert.doesNotMatch(c.name, /^\s/, 'and does not start with a blank: ' + JSON.stringify(c.name));
    assert.doesNotMatch(c.name, /[A-Za-z]{2,}/, 'and holds no English word: ' + JSON.stringify(c.name));
  });

  assert.deepEqual(errors, []);
  console.log('PASS every timer chip names itself in the reader\'s own language, with the number inside the sentence');
}).catch((e) => { console.error(e); process.exitCode = 1; });
