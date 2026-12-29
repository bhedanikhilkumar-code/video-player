// Round 9421: "load subtitles" and "add subtitles" find the card that loads them.
//
// The finder matches a phrase by substring, and the row that loads a subtitle file carried "load subtitle" in the
// singular - so "load subtitles" fell through to the loose word pass and came back with two rows that write or
// replace a file ("Save synced subtitles", "Own subtitle file" - both matching "load" inside "download" and
// "upload"), and "add subtitles", "load a subtitle file", "open subtitles" and "attach subtitles" found nothing.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => document.getElementById('palBtn').click());
  await p.waitForTimeout(600);
  const opened = await p.evaluate(() => { const d = document.getElementById('vpPal'); return !!d && d.open; });
  assert.ok(opened, 'the Search chip opens the palette');

  const search = async (q) => {
    await p.evaluate((qq) => { const i = document.getElementById('vpPalIn'); i.value = qq; i.dispatchEvent(new Event('input', { bubbles: true })); }, q);
    await p.waitForTimeout(350);
    return p.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('#vpPalList [role="option"], #vpPalList li, #vpPalList button'));
      return { n: rows.length, top: rows.length ? rows[0].textContent.replace(/[☆\s]+/g, ' ').trim() : '' };
    });
  };

  for (const q of ['load subtitles', 'add subtitles', 'load a subtitle file', 'add a subtitle file',
                   'open subtitles', 'attach subtitles', 'import subtitles', 'upload subtitles']) {
    const r = await search(q);
    assert.ok(r.n > 0, 'typing "' + q + '" finds something (' + r.n + ' rows)');
    assert.match(r.top, /^Subtitles file/, 'and the subtitles file card is the first result for "' + q + '": ' + r.top);
  }

  console.log('Round 9421: eight load-a-subtitle phrases return the file card first');
  process.exit(0);
});
