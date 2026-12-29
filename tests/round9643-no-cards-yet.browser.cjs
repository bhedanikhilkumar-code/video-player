// Round 9643 (w2): an empty deck counted itself - "0 cards" on a card with nothing in it.
//
// The recall card's count line had a sentence for one card and a sentence for many, and nothing for none, so a deck
// with no cards in it showed "0 cards" above an empty list. That is a count of nothing - the same shape as the deck
// exchange's "skipped 0 rows" in round 9633, and the card already has the sentence for the state: "No cards yet. Add
// your first question above." is what its own list says.
//
// Rendering every {n} sentence in this lane with a 0 in it is how it was found; the other zeroes in the list are
// guarded by their callers (the shortcut finder shows "No shortcut matches that", a file with no lines is refused
// before it can be counted, and the reader's fault counts are only added when they are non-zero).
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
  const count = () => p.evaluate(() => (document.getElementById('rcCount261').textContent || '').replace(/\s+/g, ' ').trim());
  const add = async (q, a) => {
    await p.fill('#rcQ261', q);
    await p.fill('#rcA261', a);
    await p.evaluate(() => document.getElementById('rcSave261').click());
    await p.waitForTimeout(400);
  };

  // Round 9646 follow-up: the count line was hidden rather than given the "no cards yet" sentence, because the list
  // below it already says that - two copies of the same sentence read as a stutter. What is checked now is that the
  // card says it once, and that no count of zero is printed anywhere in it.
  const emptyHidden = await p.evaluate(() => document.getElementById('rcCount261').hidden);
  assert.equal(emptyHidden, true, 'an empty deck shows no count line at all');
  const said = await p.evaluate(() => {
    const card = document.getElementById('recallCard261');
    const none = window.T('No cards yet. Add your first question above.');
    return { none, times: (card.innerText || '').split(none).length - 1 };
  });
  assert.equal(said.times, 1, 'and says it has no cards exactly once: ' + JSON.stringify(said));

  await add('What is one plus one?', 'Two');
  assert.equal(await p.evaluate(() => document.getElementById('rcCount261').hidden), false, 'a deck with a card shows its count line again');
  assert.equal(await count(), await p.evaluate(() => window.T('1 card')), 'one card counts as one card');
  await add('What is two plus two?', 'Four');
  assert.equal(await count(), await p.evaluate(() => window.T('{n} cards').replace('{n}', '2')), 'two cards count as two');

  assert.deepEqual(errors, []);
  console.log('PASS an empty deck says it has no cards instead of counting zero');
}).catch((e) => { console.error(e); process.exitCode = 1; });
