// Round 9830 (worker 11): the one-star button asked for "1 stars".
//
// The Rate backlog card draws five buttons per unrated video and labels each with the sentence "Rate {n} stars",
// with n substituted, so the first button - the one a person taps to give a single star - announced
// "Rate 1 stars: <title>" in English and every screen reader read it that way. The app already carries both words
// ("star" and "stars") and its own singular/plural rule at the neighbouring counters ("1 rating cleared" against
// "N ratings cleared"), so this is the sentence that was never given a singular form.
//
// The guard reads the labels off the live card, so it measures what is announced rather than what the source says.
// Mutation check: put "Rate {n} stars" back for n = 1 and the first assertion goes red on "Rate 1 stars".
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      favs: [{ id: 'aaaaaaaaaa1', title: 'Unrated one', t: 100, done: false }],
      later: [], hist: [], queue: []
    }));
  });
  await boot();
  await p.waitForTimeout(300);

  const labels = await p.evaluate(() => {
    const card = document.getElementById('rateBacklogCard');
    if (!card) return null;
    if (!card.open) card.open = true;
    return [...card.querySelectorAll('#rbList button')].map((b) => b.getAttribute('aria-label'));
  });
  assert.ok(labels, 'the Rate backlog card exists');
  assert.equal(labels.length, 5, 'five star buttons for the one unrated favourite: ' + JSON.stringify(labels));
  console.log('LABELS ' + JSON.stringify(labels));

  assert.match(labels[0], /^Rate 1 star: /, 'one star is asked for in the singular: ' + labels[0]);
  assert.doesNotMatch(labels[0], /1 stars/, 'and never says "1 stars": ' + labels[0]);
  for (let n = 2; n <= 5; n++) {
    assert.match(labels[n - 1], new RegExp('^Rate ' + n + ' stars: '), 'the plural stays for ' + n + ': ' + labels[n - 1]);
  }

  // The tap still writes the rating the button names.
  await p.evaluate(() => document.querySelectorAll('#rateBacklogCard #rbList button')[0].click());
  await p.waitForTimeout(300);
  const stored = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-rate.v1') || '{}'));
  assert.equal(stored['aaaaaaaaaa1'], 1, 'the one-star tap stores one star: ' + JSON.stringify(stored));

  assert.deepEqual(errors, []);
  console.log('PASS the one-star button asks for one star');
}).catch((e) => { console.error(e); process.exitCode = 1; });
