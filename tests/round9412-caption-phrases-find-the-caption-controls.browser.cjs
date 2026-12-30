// Round 9412: the words a person types for captions and subtitles find the control that changes them.
//
// Round 9411 found the shape: the finder matches a phrase by substring, so an entry whose keywords hold single words
// ("subtitle", "font", "bigger" in different places) is unfindable by the phrase somebody actually types. Measured on
// main, "caption font", "find in subtitles", "make captions bigger" and "subtitle size bigger" all returned zero rows,
// and "download subtitles" returned the F9 key row instead of the row that saves the file. This pins the phrase to the
// row that does the job, first in the list - a row buried under a shortcut key is not found either.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => document.getElementById('palBtn').click());
  await p.waitForTimeout(600);
  const opened = await p.evaluate(() => { const d = document.getElementById('vpPal'); return !!d && d.open; });
  assert.ok(opened, 'the Search chip opens the palette');

  const search = async (q) => {
    await p.evaluate((qq) => { const i = document.getElementById('vpPalIn'); i.value = qq; i.dispatchEvent(new Event('input', { bubbles: true })); }, q);
    await p.waitForTimeout(400);
    return p.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('#vpPalList [role="option"], #vpPalList li, #vpPalList button'));
      return { n: rows.length, top: rows.length ? rows[0].textContent.replace(/[☆\s]+/g, ' ').trim() : '' };
    });
  };

  const want = [
    ['caption font', /^Subtitle font/],
    ['find in subtitles', /^Search subtitles/],
    ['search in subtitles', /^Search subtitles/],
    ['make captions bigger', /^Caption size/],
    ['subtitle size bigger', /^Own subtitle size/],
    ['download subtitles', /^Save synced subtitles/]
  ];
  for (const [q, top] of want) {
    const r = await search(q);
    assert.ok(r.n > 0, 'typing "' + q + '" finds something (' + r.n + ' rows)');
    assert.match(r.top, top, 'and the control row is the first result for "' + q + '": ' + r.top);
  }

  console.log('Round 9412: six caption phrases return the caption control first');
  process.exit(0);
});
