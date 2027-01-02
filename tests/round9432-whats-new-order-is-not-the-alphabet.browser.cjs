// Round 9432: the What's new card lists additions by their round, not as an alphabet.
//
// Round 9425 gave the card a declared order and broke the ties by name. Only four entries declare a round, so
// the rows below them read A to Z ("Auto-save moments", "Chapter previous and next", ...) under a heading that
// promises the latest additions. Each announcement's own round is read from the comment above it in index.html
// now, so the rows below the newest are recent rounds instead of the alphabet, and the list is the same on
// every load.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const readCard = async () => {
    await boot();
    // Every staggered announcement has to fire before the card is read, so this is the finished list.
    await p.waitForTimeout(19000);
    await p.evaluate(() => {
      const ul = document.getElementById('whatsNewList');
      const sec = ul && ul.closest('section');
      const tog = sec && sec.querySelector('.sec-toggle');
      if (tog && sec.classList.contains('sec-collapsed')) tog.click();
    });
    await p.waitForTimeout(900);
    return p.evaluate(() => Array.from(document.getElementById('whatsNewList').children)
      .map((e) => (e.textContent || '').replace(/\s+/g, ' ').trim().replace(/^New/, '').replace(/→$/, '').trim())
      .filter(Boolean));
  };

  const shown = await readCard();
  assert.ok(shown.length >= 8, 'the card shows its rows: ' + shown.length);

  // The card has to be able to say what round each row came from. On main it cannot: every entry but the four
  // that declare one carries no round, so the card sorts those rows by name and reads as an alphabet.
  const check = await p.evaluate(() => (window.__vpWnewOrderCheck3285 ? window.__vpWnewOrderCheck3285() : null));
  assert.ok(check && check.raw.length > 100, 'the card can say what it holds and what it shows (on main it knows no round, so it sorts by name)');

  // What a person reads below the newest row.
  const tail = shown.slice(1);
  assert.ok(tail.length >= 6, 'the card has rows below the newest: ' + JSON.stringify(tail));
  assert.notDeepEqual(tail, tail.slice().sort(), 'the rows below the newest are not in alphabetical order: ' + JSON.stringify(tail));
  assert.equal(check.sorted[0], 'Own subtitle look', 'the newest round is first: ' + JSON.stringify(check.sorted.slice(0, 3)));
  assert.deepEqual(shown, check.sorted.slice(0, shown.length), 'the card shows the head of that order: ' + JSON.stringify(shown.slice(0, 4)));

  // The whole list, not only the ten on screen: the rounds never go back up.
  const ord = {};
  check.ords.forEach((x) => { ord[x[0]] = x[1]; });
  const orders = check.sorted.map((n) => ord[n]);
  for (let i = 1; i < orders.length; i++) {
    assert.ok(orders[i] <= orders[i - 1], 'the list is ordered by round, newest first, at ' + i + ': ' + orders.slice(Math.max(0, i - 3), i + 2).join(','));
  }
  assert.ok(check.ords.filter((x) => x[1] > 0).length > 400, 'the rounds are known for most of the list: ' + check.ords.filter((x) => x[1] > 0).length);

  // Two loads of the same build show the same ten rows: the order is declared, never the race between timers.
  const again = await readCard();
  assert.deepEqual(again, shown, 'two loads show the same ten rows');

  console.log('Round 9432: the What\'s new card lists additions by their round, not as an alphabet');
  process.exit(0);
});
