// Round 9435: a guard for the Keyboard shortcuts list - every key the Customize shortcuts card offers is named
// by a row in the list.
//
// The list is the surface that promises every shortcut, and the card under it lets a person rebind twelve
// actions. Two lists of the same keys live apart, so an action added to the card without a row leaves a key
// the list cannot name - the fault round 9434 fixed by hand for Ctrl + K, caught here instead of by hand.
// This is a guard, not a fix: it passes on main.
const assert = require('node:assert/strict');

// The words a row may print for a key. The card shows "Space" where the list prints the word, and ">" / "<"
// where the list prints the shifted period and comma keys.
const TOKENS = {
  Space: ['Space'],
  Left: ['Left'], Right: ['Right'], Up: ['Up'], Down: ['Down'],
  '>': ['>', '.'], '<': ['<', ',']
};

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(2500);

  const card = await p.evaluate(() => {
    const c = document.getElementById('keymapCard');
    if (!c) return null;
    if (c.tagName === 'DETAILS') c.open = true;
    const names = Array.from(document.querySelectorAll('#kmGrid .km-name')).map((e) => (e.textContent || '').trim());
    const keys = Array.from(document.querySelectorAll('#kmGrid .km-key')).map((e) => (e.textContent || '').trim());
    const rows = Array.from(document.querySelectorAll('#scBox ul li')).map((li) => ({
      id: li.id,
      // A row prints "J / L" and "Shift + Left / Right" as one bold run, so each key is taken apart.
      keys: Array.from(li.querySelectorAll('b'))
        .reduce((all, b) => all.concat((b.textContent || '').split(/[/+]/).map((x) => x.trim()).filter(Boolean)), []),
      text: (li.textContent || '').replace(/\s+/g, ' ').trim()
    }));
    return { pairs: names.map((n, i) => [n, keys[i]]), rows };
  });
  assert.ok(card && card.pairs.length >= 10, 'the Customize shortcuts card lists its actions: ' + (card ? card.pairs.length : 'no card'));

  const missing = [];
  card.pairs.forEach(([name, key]) => {
    const want = TOKENS[key] || [key];
    const found = card.rows.some((r) => r.keys.some((k) => want.indexOf(k) >= 0));
    if (!found) missing.push(name + ' = ' + key);
  });
  assert.deepEqual(missing, [], 'every key the card offers is named by a row in the list: missing ' + JSON.stringify(missing));

  console.log('Round 9435: every key the Customize shortcuts card offers is named by a row in the list (' + card.pairs.length + ' actions, ' + card.rows.length + ' rows)');
  process.exit(0);
});
