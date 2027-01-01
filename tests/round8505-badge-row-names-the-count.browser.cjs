// Round 8505: the badge row said how to read a badge but never how many were earned - thirteen chips
// whose earned ones are told apart by colour alone, so "how far along am I" took counting them by
// eye. The line under the row names the count now, in the app's language.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const seed = async (lang, earned) => {
    const days = {}; days[dk(new Date())] = 600;
    await p.evaluate(([s, l, b]) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(s));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, langPick360: true, lowFxHinted: true, badgesSeed: true, badges: b }));
      localStorage.removeItem('vp-library.v1');
    }, [{ total: 600, plays: 5, firstDay: dk(new Date()), videos: { dQw4w9WgXcQ: { secs: 600, plays: 5, title: 'T' } }, days, hours: { 20: 600 } }, lang, earned]);
    await boot();
    return p.evaluate(() => (document.getElementById('badgesLab') || {}).textContent);
  };
  // Five plays earns "First watch" and nothing else.
  const one = await seed('en', { first: true });
  assert.equal(one, 'Badges \u00b7 1 of 13 earned \u00b7 tap one to see how to earn it',
    'the row names how many badges are earned, got ' + JSON.stringify(one));
  // A device that has also kept three favourites and an hour: First watch, One hour, Collector.
  const three = await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [{ id: 'aaaaaaaaaaa', title: 'A' }, { id: 'bbbbbbbbbbb', title: 'B' }, { id: 'ccccccccccc', title: 'C' }, { id: 'ddddddddddd', title: 'D' }, { id: 'eeeeeeeeeee', title: 'E' }] }));
    return true;
  });
  assert.ok(three);
  await boot();
  const counted = await p.evaluate(() => (document.getElementById('badgesLab') || {}).textContent);
  assert.match(counted, /^Badges \u00b7 [2-4] of 13 earned \u00b7 /, 'the count follows the badges actually earned, got ' + JSON.stringify(counted));
  // The same line in Hindi, with the count in its own word order.
  // Round 8505 keeps a singular row for one earned badge ("1 of {total} earned" at index.html:24683,
  // "{total} \u092e\u0947\u0902 \u0938\u0947 1 \u092e\u093f\u0932\u093e") beside the plural one, because a digit in the plural
  // row read as a different sentence as badges were earned. This expectation still carried the plural form.
  const hi = await seed('hi', { first: true });
  assert.equal(hi, '\u092c\u0948\u091c \u00b7 13 \u092e\u0947\u0902 \u0938\u0947 1 \u092e\u093f\u0932\u093e \u00b7 \u090f\u0915 \u091f\u0948\u092a \u0915\u0930\u0947\u0902 - \u0915\u0948\u0938\u0947 \u0915\u092e\u093e\u090f\u0902, \u0926\u093f\u0916\u0947\u0917\u093e',
    'the Hindi line says it in Hindi, got ' + JSON.stringify(hi));
  console.log('PASS the badge row names how many badges are earned');
});
