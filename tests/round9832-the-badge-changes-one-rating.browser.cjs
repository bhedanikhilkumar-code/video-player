// Round 9832 (worker 11): a rating could be given and never changed.
//
// A rating could be set from two places - the Rate backlog card (unrated rows only) and the after-finishing card
// (unrated favourites only) - and the badge on a library row was a read-only <i>. So a mis-tap was permanent: the only
// way back was "Clear ratings", which wipes every rating in the app. The badge is the control now: tap it and the
// rating steps 1 to 5 and once more to clear that one rating, writing the same store the other two surfaces write.
//
// This guard drives the real path: rate from the backlog card, then change and clear from the badge, reading the store,
// the badge and the backlog counter each time - the counter is the sentence that would lie if a cleared rating did not
// go back to unrated.
//
// Mutation check: put the read-only <i> back and the second assertion ("the badge is a control") goes red.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      favs: [{ id: 'aaaaaaaaaa1', title: 'Unrated fav', t: 100, done: false }],
      later: [], hist: [], queue: []
    }));
  });
  await boot();
  await p.waitForTimeout(400);

  const store = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-rate.v1') || '{}'));
  const badge = () => p.evaluate(() => {
    const b = document.querySelector('.rate-badge');
    return b ? { tag: b.tagName, text: b.textContent.trim(), label: b.getAttribute('aria-label'), title: b.title } : null;
  });
  const backlog = () => p.evaluate(() => {
    const card = document.getElementById('rateBacklogCard');
    if (!card) return null;
    if (!card.open) card.open = true;
    return { count: (document.getElementById('rbCount') || {}).textContent, rows: [...card.querySelectorAll('#rbList li')].map((li) => li.textContent.trim().slice(0, 30)) };
  });

  // 1. Rate three stars from the backlog card, which is how a person rates today.
  await p.evaluate(() => {
    const card = document.getElementById('rateBacklogCard');
    if (!card.open) card.open = true;
    card.querySelectorAll('#rbList button')[2].click();
  });
  await p.waitForTimeout(400);
  assert.equal((await store())['aaaaaaaaaa1'], 3, 'three stars stored: ' + JSON.stringify(await store()));
  const b1 = await badge();
  assert.ok(b1, 'the row carries a rating badge');
  assert.equal(b1.text, '★ 3', 'the badge shows the rating: ' + JSON.stringify(b1));
  assert.equal(b1.tag, 'BUTTON', 'the badge is a control, not a read-only badge: ' + JSON.stringify(b1));
  assert.match(b1.label || '', /Tap to change the rating/, 'and says what a tap does: ' + (b1.label || ''));
  assert.match((await backlog()).count, /1\/1/, 'the backlog counts it as rated');

  // 2. Change it from the badge: 3 -> 4.
  await p.evaluate(() => document.querySelector('.rate-badge').click());
  await p.waitForTimeout(400);
  assert.equal((await store())['aaaaaaaaaa1'], 4, 'the badge tap stores four: ' + JSON.stringify(await store()));
  assert.equal((await badge()).text, '★ 4', 'and the badge follows');
  assert.match((await backlog()).count, /1\/1/, 'still counted as rated');

  // 3. Two more taps reach five, then clear that one rating.
  await p.evaluate(() => document.querySelector('.rate-badge').click());
  await p.waitForTimeout(300);
  assert.equal((await store())['aaaaaaaaaa1'], 5, 'five: ' + JSON.stringify(await store()));
  await p.evaluate(() => document.querySelector('.rate-badge').click());
  await p.waitForTimeout(400);
  const after = await store();
  assert.ok(!(after['aaaaaaaaaa1'] >= 1), 'the last tap clears this one rating: ' + JSON.stringify(after));
  assert.equal(await badge(), null, 'and the badge is gone');
  const bl = await backlog();
  assert.match(bl.count, /0\/1/, 'the backlog counts it as unrated again: ' + JSON.stringify(bl.count));
  assert.ok(bl.rows.some((r) => /Unrated fav/.test(r)), 'and lists the row again: ' + JSON.stringify(bl.rows));

  assert.deepEqual(errors, []);
  console.log('PASS the badge changes one rating and clears it, and the backlog counter follows');
}).catch((e) => { console.error(e); process.exitCode = 1; });
