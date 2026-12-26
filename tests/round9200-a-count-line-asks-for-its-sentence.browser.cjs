// Round 9200: a count line asks for the sentence that agrees with its count.
//
// Hindi and Gujarati both put a plural after a number above one and a singular after one, so a single sentence
// cannot serve every count: the badges line read "12 માંથી 1 મળ્યા" and the tidy line "20 में से 1 टाइटल साफ़ हो
// सकते हैं". Round 9199 fixed two of these one at a time; this is the helper the next line asks instead of
// keeping a second sentence beside the first, and the two lines that needed it now use it.
//
// The test calls the helper at a count of one and at a count of several in both languages, and fails if a
// singular row is missing - a missing row shows the English key on a Hindi page, which is the failure the
// helper would otherwise hide.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const setLang = (lg) => p.evaluate((lg) => {
    const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
    v.lang = lg; v.langPick360 = true; localStorage.setItem(k, JSON.stringify(v));
  }, lg);
  const line = (one, many, n, vars) => p.evaluate(([one, many, n, vars]) => {
    if (typeof window.__vpCountLine !== 'function') return { missing: true };
    return { text: window.__vpCountLine(one, many, n, vars),
      oneRow: window.T ? window.T(one) !== one : null };
  }, [one, many, n, vars]);

  await setLang('hi');
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const hiEarnedOne = await line('One of {total} earned', '{n} of {total} earned', 1, { n: 1, total: 12 });
  assert.ok(!hiEarnedOne.missing, 'the count line helper is on the page');
  assert.equal(hiEarnedOne.text, '12 में से एक मिला', 'Hindi says one badge earned as one');
  const hiEarnedMany = await line('One of {total} earned', '{n} of {total} earned', 4, { n: 4, total: 12 });
  assert.equal(hiEarnedMany.text, '12 में से 4 मिले', 'and four badges as four');

  const hiTidyOne = await line('One of {t} titles can be tidied', '{n} of {t} titles can be tidied', 1, { n: 1, t: 20 });
  assert.equal(hiTidyOne.text, '20 में से एक टाइटल साफ़ हो सकता है', 'Hindi says one title as one');
  const hiTidyMany = await line('One of {t} titles can be tidied', '{n} of {t} titles can be tidied', 3, { n: 3, t: 20 });
  assert.equal(hiTidyMany.text, '20 में से 3 टाइटल साफ़ हो सकते हैं', 'and three titles as three');

  await setLang('gu');
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const guEarnedOne = await line('One of {total} earned', '{n} of {total} earned', 1, { n: 1, total: 12 });
  assert.equal(guEarnedOne.text, '12 માંથી એક મળ્યું', 'Gujarati says one badge earned as one');
  const guEarnedMany = await line('One of {total} earned', '{n} of {total} earned', 4, { n: 4, total: 12 });
  assert.equal(guEarnedMany.text, '12 માંથી 4 મળ્યા', 'and four badges as four');
  const guTidyOne = await line('One of {t} titles can be tidied', '{n} of {t} titles can be tidied', 1, { n: 1, t: 20 });
  assert.equal(guTidyOne.text, '20 માંથી એક ટાઇટલ સાફ થઈ શકે', 'Gujarati says one title as one');

  // A singular row that is missing shows the English key, which the counts above would catch - so the check
  // is that neither key comes back as itself.
  const rows = await p.evaluate(() => ['One of {total} earned', 'One of {t} titles can be tidied']
    .map((k) => ({ k, same: window.T(k) === k })));
  assert.deepEqual(rows.filter((r) => r.same), [], 'every singular count line has a translation row');

  assert.deepEqual(errors, []);
  console.log('PASS a count line asks for the sentence that agrees with its count');
}).catch((e) => { console.error(e); process.exitCode = 1; });
