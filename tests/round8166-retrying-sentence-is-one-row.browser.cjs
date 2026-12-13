/* Round 8166 (w2): the download status line was two rows glued around a number - T("Retrying ") + n + " " +
   T("failed downloads.") - so the number landed where English puts it and the Hindi read "दोबारा कोशिश: 3
   डाउनलोड फिर की जा रहे हैं.", saying "again" twice, with Gujarati doubling "ફેરી" the same way. One row with the
   number in it now, so each language puts the number where its own grammar wants it.
   Driven in the app through its own T(): the sentence is read in English, Hindi and Gujarati with a number
   substituted, and each is checked for the number in place, the language's own script, and a single "again".
   The call site is checked too, because a sentence can be fixed in the table and left glued in the code.
   Not covered here: the download queue itself, which needs a real failed download to reach this line - so the
   line is proved as a sentence, not as a rendered status. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('./round445-harness.cjs')(async ({ p, errors }) => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  // Code lines only: the comment above the new row quotes the old glued shape, and a check that reads comments
  // as code would fail on its own documentation.
  const code = src.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  assert.ok(code.indexOf('T("Retrying ") + n') < 0, 'the call site no longer glues two translated pieces together');
  assert.ok(code.indexOf('T("Retrying {n} failed downloads.").replace("{n}", n)') > 0, 'it uses the one row with the number in it');

  const say = (lang) => p.evaluate(async (lg) => {
    const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    prefs.lang = lg; localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
    const btn = document.getElementById('langBtn');
    // use the app's own switch so the page really changes language
    for (let i = 0; i < 3 && document.documentElement.lang !== lg; i++) btn.click();
    await new Promise((r) => setTimeout(r, 400));
    return window.T("Retrying {n} failed downloads.").replace('{n}', 3);
  }, lang);

  const count = (s, sub) => s.split(sub).length - 1;

  let t = await say('en');
  assert.match(t, /^Retrying 3 failed downloads\.$/, 'English: ' + JSON.stringify(t));
  assert.equal(count(t.toLowerCase(), 'retry'), 1, 'and says it once: ' + JSON.stringify(t));

  t = await say('hi');
  assert.match(t, /[\u0900-\u097F]/, 'Hindi: ' + JSON.stringify(t));
  assert.match(t, /3/, 'with the number in place: ' + JSON.stringify(t));
  assert.equal(count(t, 'फिर'), 1, 'and "again" once, not twice: ' + JSON.stringify(t));

  t = await say('gu');
  assert.match(t, /[\u0A80-\u0AFF]/, 'Gujarati: ' + JSON.stringify(t));
  assert.match(t, /3/, 'with the number in place: ' + JSON.stringify(t));
  assert.equal(count(t, 'ફરી'), 1, 'and "again" once, not twice: ' + JSON.stringify(t));
});
