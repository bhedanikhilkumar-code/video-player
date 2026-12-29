/* Round 8182 (w2): the Gujarati lines that order a list by length disagreed with each other about the noun they
   agree with. Six said "સૌથી ટૂંકો / લાંબો પહેલા" (masculine, agreeing with વિડિયો, the thing being ordered) and
   seven said "ટૂંકું / લાંબું" (neuter, agreeing with nothing on screen) or, in two cases, "નાની / લાંબી"
   (feminine, and "નાની" means small rather than short). Every one of these lines orders videos, so the
   masculine form is the one that agrees with what the reader is looking at.
   The guard is the family, not the sentences: each key is read through the app's own T() and its Gujarati must
   use the masculine form and must not use the neuter or feminine one. It does not check gender in general -
   that is not checkable mechanically, because a word's correct form depends on the noun it attaches to, and a
   guard that fired on correct lines would be switched off. Only the length words are covered, and only in
   lines whose whole job is ordering videos by length. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p }) => {
  await p.evaluate(async () => {
    for (let i = 0; i < 4 && document.documentElement.lang !== 'gu'; i++) {
      document.getElementById('langBtn').click();
      await new Promise((r) => setTimeout(r, 500));
    }
  });
  const read = (key) => p.evaluate((k) => window.T(k), key);

  const KEYS = [
    'Sort: Shortest', 'Sort: Longest', 'Sort: shortest first', 'Sort: longest first',
    'Sort: shortest first · after current', 'Sort: longest first · after current',
    'Queue sorted: shortest first', 'Queue sorted: longest first',
    'Shortest first sort', 'Playlist sorted, shortest first:', 'Playlist sorted, longest first:',
    'Longest', 'shortest here is about',
    // the Mix builder's Order control orders the same videos by the same lengths
    'Shortest first',
  ];
  const WRONG = ['ટૂંકું', 'લાંબું', 'નાની', 'નાના', 'લાંબી'];
  const seen = [];
  for (const key of KEYS) {
    const text = await read(key);
    assert.match(text, /[\u0A80-\u0AFF]/, 'the line is in Gujarati: ' + key + ' -> ' + JSON.stringify(text));
    for (const bad of WRONG) {
      assert.ok(text.indexOf(bad) < 0, 'a line that orders videos uses the form that agrees with વિડિયો, not "' + bad + '": ' + key + ' -> ' + JSON.stringify(text));
    }
    seen.push(text);
  }
  console.log('Round 8182: ' + seen.length + ' Gujarati lines that order videos by length use the masculine form');
});
