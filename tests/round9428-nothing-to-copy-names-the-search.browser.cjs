// Round 9428: a search that matched nothing does not claim the shortcut list is gone.
//
// The copy chip's empty answer said "There is no shortcut list to copy." whether the list was empty or the find box had
// filtered every row away - so a person who typed a word with no match and tapped copy was told the list did not exist,
// with 62 rows sitting behind the box. The sentence names the search when a search is what emptied it.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const b = document.getElementById('scBox'); if (b) b.open = true; });
  await p.waitForTimeout(300);
  await p.evaluate(() => { window.__cp = []; navigator.clipboard.writeText = (x) => { window.__cp.push(x); return Promise.resolve(); }; });

  const type = async (q) => {
    await p.evaluate((qq) => { const i = document.getElementById('scFind'); i.value = qq; i.dispatchEvent(new Event('input', { bubbles: true })); }, q);
    await p.waitForTimeout(300);
  };
  const copy = async () => {
    await p.evaluate(() => { window.__cp.length = 0; document.getElementById('scCopyBtn').click(); });
    await p.waitForTimeout(500);
    return p.evaluate(() => ({
      note: (document.getElementById('scCopyMsg').textContent || '').trim(),
      copied: window.__cp.length ? window.__cp[0].split('\n').filter(Boolean).length : 0
    }));
  };

  // A search with no match: the note names the search, and nothing is copied.
  await type('zzzz');
  const none = await copy();
  assert.equal(none.note, 'No shortcut matches that, so there is nothing to copy.', 'the note names the search: ' + none.note);
  assert.equal(none.copied, 0, 'and nothing is copied');

  // The same box with a word that matches still copies what is left.
  await type('shift');
  const some = await copy();
  assert.match(some.note, /^Copied 2 matching shortcuts\.$/, 'a matching search copies the matching rows: ' + some.note);
  assert.equal(some.copied, 3, 'two rows plus the heading line (' + some.copied + ')');

  // And the whole list still copies when the box is empty.
  await type('');
  const all = await copy();
  assert.match(all.note, /^Copied 62 shortcuts\.$/, 'the whole list copies: ' + all.note);

  console.log('Round 9428: a search that matched nothing names the search, not a missing list');
  process.exit(0);
});
