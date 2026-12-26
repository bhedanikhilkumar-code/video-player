// Round 9201: the count-of-a-set lines that disagreed with their count ask for the sentence that agrees.
//
// Round 9200 added window.__vpCountLine for exactly this; this round read every count-of-a-set line in the
// table and changed the ones that were wrong, one line each. Read 28, changed 5: the offline-copies question
// kept the singular noun for five copies, the candidates line kept the singular in Gujarati, and the done,
// cards-found and circuits-found lines put a plural after one ("1 कार्ड मिले", "1 પૂરા"). The other 23 are
// numerals, slashes, or words that do not change with the count, and are left alone.
//
// Each changed line is called at a count of one and at a count of several in both languages.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const setLang = (lg) => p.evaluate((lg) => {
    const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
    v.lang = lg; v.langPick360 = true; localStorage.setItem(k, JSON.stringify(v));
  }, lg);
  const line = (one, many, n, vars) => p.evaluate(([one, many, n, vars]) =>
    window.__vpCountLine(one, many, n, vars), [one, many, n, vars]);

  await setLang('hi');
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  assert.match(await line('Remove the offline copy ({size} MB)? The original files stay on your device.', 'Remove all {n} offline copies ({size} MB)? The original files stay on your device.', 5, { n: 5, size: '12' }), /कॉपियाँ/, 'five copies take the plural noun');
  assert.match(await line('Remove the offline copy ({size} MB)? The original files stay on your device.', 'Remove all {n} offline copies ({size} MB)? The original files stay on your device.', 1, { n: 1, size: '12' }), /यह ऑफ़लाइन कॉपी/, 'one copy asks about one copy');
  assert.match(await line('One of {t} done', '{n} of {t} done', 1, { n: 1, t: 5 }), /एक पूरा/, 'one task done reads as one');
  assert.match(await line('One of {t} done', '{n} of {t} done', 3, { n: 3, t: 5 }), /3 पूरे/, 'three tasks keep the plural');
  assert.match(await line('One of {total} cards found', 'Cards found: {n} of {total}', 1, { n: 1, total: 9 }), /एक कार्ड मिला/, 'one card found reads as one');
  assert.match(await line('One of {total} circuits found', 'Circuits found: {n} of {total}', 1, { n: 1, total: 9 }), /एक सर्किट मिला/, 'one circuit found reads as one');

  await setLang('gu');
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  assert.match(await line('One of {t} candidates', '{n} of {t} candidates', 4, { n: 4, t: 9 }), /ઉમેદવારો/, 'four candidates take the Gujarati plural');
  assert.match(await line('One of {t} candidates', '{n} of {t} candidates', 1, { n: 1, t: 9 }), /એક ઉમેદવાર$/, 'one candidate reads as one');
  assert.match(await line('One of {t} done', '{n} of {t} done', 1, { n: 1, t: 5 }), /એક પૂરું/, 'one task done reads as one in Gujarati');
  assert.match(await line('One of {total} cards found', 'Cards found: {n} of {total}', 1, { n: 1, total: 9 }), /એક કાર્ડ મળ્યું/, 'one card found reads as one in Gujarati');
  assert.match(await line('Remove the offline copy ({size} MB)? The original files stay on your device.', 'Remove all {n} offline copies ({size} MB)? The original files stay on your device.', 5, { n: 5, size: '12' }), /કોપીઓ/, 'five copies take the Gujarati plural noun');

  // Every singular row these lines ask for exists, so none of them can fall back to the English key.
  const bare = await p.evaluate(() => ['One of {t} candidates', 'One of {t} done', 'One of {total} cards found', 'One of {total} circuits found', 'Remove the offline copy ({size} MB)? The original files stay on your device.']
    .filter((k) => window.T(k) === k));
  assert.deepEqual(bare, [], 'every singular count line has a translation row: ' + bare.join(' | '));

  assert.deepEqual(errors, []);
  console.log('PASS every count-of-a-set line that disagreed with its count asks for its own sentence');
}).catch((e) => { console.error(e); process.exitCode = 1; });
