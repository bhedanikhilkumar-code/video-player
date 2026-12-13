// Round 9457 (w2): the shortcut sheet's find box matched the whole sentence of a row, so the most natural
// question a person asks a shortcut list - "what does M do?" - typed as one letter matched every row whose
// wording happened to contain that letter. "m" showed 35 of 64 rows and "f" showed 47, so the row they
// wanted was buried in most of the list. A one-character query is matched against the key caps in the row
// now; a longer query still searches the sentence, which is how "volume" finds the rows that mention it.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  const type = (q) => p.evaluate((v) => {
    const i = document.getElementById('scFind');
    i.value = v; i.dispatchEvent(new Event('input', { bubbles: true }));
    const lis = [...document.querySelectorAll('#scBox ul li')];
    const shown = lis.filter((l) => !l.hidden);
    return {
      count: (document.getElementById('scFindCount') || {}).textContent || '',
      shown: shown.length,
      total: lis.length,
      texts: shown.map((l) => l.textContent.replace(/\s+/g, ' ').trim()),
    };
  }, q);

  const m = await type('m');
  assert.ok(m.total > 40, 'the sheet has its rows (' + m.total + ')');
  assert.ok(m.shown < 12, 'one letter no longer returns most of the sheet (' + m.shown + ' of ' + m.total + ')');
  assert.ok(m.texts.some((t) => /^M\b/.test(t)), 'the row for M is among them (' + JSON.stringify(m.texts.slice(0, 6)) + ')');
  assert.ok(!m.texts.some((t) => /Page Up/.test(t)), 'and a row that only has an m inside a word is gone (' + JSON.stringify(m.texts.slice(0, 6)) + ')');
  assert.match(m.count, /Showing/, 'the count line still reports what is left (' + m.count + ')');

  // A longer query still searches the sentence, so the words of a row still find it.
  const volume = await type('volume');
  assert.ok(volume.shown >= 3, 'a word query still matches the rows that mention it (' + volume.shown + ')');
  assert.ok(volume.texts.every((t) => /volume/i.test(t)), 'and every row it returns mentions the word');

  // A key that no row caps - a letter only ever inside words - finds nothing rather than everything.
  const q = await type('q');
  assert.ok(q.shown <= 4, 'a key query stays small (' + q.shown + ' of ' + q.total + ')');

  const none = await type('zzzz');
  assert.equal(none.shown, 0, 'a query that matches nothing still shows nothing');
  assert.equal(await p.evaluate(() => document.getElementById('scFindEmpty').hidden), false, 'and the no-match note is up');

  assert.deepEqual(errors, []);
  console.log('PASS one letter in the shortcut finder matches the keys, not every sentence containing it');
}).catch((e) => { console.error(e); process.exitCode = 1; });
