// Round 9428: a search that matched nothing does not claim the shortcut list is gone.
//
// The copy chip's empty answer said "There is no shortcut list to copy." whether the list was empty or the find box had
// filtered every row away - so a person who typed a word with no match and tapped copy was told the list did not exist,
// with 62 rows sitting behind the box. The sentence names the search when a search is what emptied it.
//
// Round 9094: this pin carried the row counts of its day - "shift" matched two rows and the list was 62 long - so the
// day the list grew to 64 it read the copy as a lie: it expected "Copied 2 matching shortcuts." against a note saying 3.
// Measured before repairing: the box showed three rows for "shift", the note said 3, and the copied text was the heading
// plus those same three rows - the count and the selection agreed, and only the pin was stale. The numbers come from the
// page now, and the copy is held to the rows the search actually leaves: the note's number is the number of rows on
// screen, it is the same number the count line shows, and every line copied is one of those rows, so a copy that
// over-reaches fails here even if its own note is consistent.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const b = document.getElementById('scBox'); if (b) b.open = true; });
  await p.waitForTimeout(300);
  await p.evaluate(() => { window.__cp = []; navigator.clipboard.writeText = (x) => { window.__cp.push(x); return Promise.resolve(); }; });

  const flat = (s) => (s || '').replace(/\s+/g, ' ').trim();

  const type = async (q) => {
    await p.evaluate((qq) => { const i = document.getElementById('scFind'); i.value = qq; i.dispatchEvent(new Event('input', { bubbles: true })); }, q);
    await p.waitForTimeout(300);
    return p.evaluate(() => ({
      rows: [...document.querySelectorAll('#scBox ul li')].filter((li) => !li.hidden).map((li) => li.textContent.replace(/\s+/g, ' ').trim()),
      shown: (() => { const t = document.getElementById('scFindCount').textContent || ''; const m = /^Showing one of/.test(t) ? 1 : (t.match(/\d+/) || [null])[0]; return m === null ? null : Number(m); })(),
    }));
  };
  const copy = async () => {
    await p.evaluate(() => { window.__cp.length = 0; document.getElementById('scCopyBtn').click(); });
    await p.waitForTimeout(500);
    return p.evaluate(() => ({
      note: (document.getElementById('scCopyMsg').textContent || '').trim(),
      lines: window.__cp.length ? window.__cp[0].split('\n').filter(Boolean).map((l) => l.replace(/\s+/g, ' ').trim()) : [],
    }));
  };

  // A search with no match: the note names the search, and nothing is copied.
  await type('zzzz');
  const none = await copy();
  assert.equal(none.note, 'No shortcut matches that, so there is nothing to copy.', 'the note names the search: ' + none.note);
  assert.equal(none.lines.length, 0, 'and nothing is copied');

  // The same box with a word that matches copies exactly the rows the search leaves, and counts them the same way.
  const some = await type('shift');
  assert.ok(some.rows.length > 0, 'the word matches rows (' + some.rows.length + ')');
  assert.equal(some.shown, some.rows.length, 'the count line and the rows agree (' + some.shown + ' vs ' + some.rows.length + ')');
  const copiedSome = await copy();
  const claim = copiedSome.note.match(/^Copied (\d+) matching shortcuts?\.$/);
  assert.ok(claim, 'a matching search says how many it copied: ' + copiedSome.note);
  assert.equal(Number(claim[1]), some.rows.length, 'the number is the rows on screen (' + copiedSome.note + ' over ' + some.rows.length + ' rows)');
  assert.equal(copiedSome.lines.length, some.rows.length + 1, 'the heading plus one line per row (' + copiedSome.lines.length + ')');
  assert.deepEqual(copiedSome.lines.slice(1), some.rows, 'and every line is one of those rows, in order');

  // And the whole list still copies when the box is empty.
  const all = await type('');
  const copiedAll = await copy();
  assert.match(copiedAll.note, new RegExp('^Copied ' + all.rows.length + ' shortcuts\\.$'), 'the whole list copies: ' + copiedAll.note);
  assert.equal(copiedAll.lines.length, all.rows.length + 1, 'every row plus the heading (' + copiedAll.lines.length + ' of ' + all.rows.length + ')');
  assert.deepEqual(copiedAll.lines.slice(1), all.rows, 'and the copy is the list on screen, in order');

  assert.deepEqual(errors, []);
  console.log('Round 9428: the shortcut copy counts and carries exactly the rows the search leaves, and names the search when it leaves none');
}).catch((e) => { console.error(e); process.exitCode = 1; });
