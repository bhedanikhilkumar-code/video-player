// Round 9411: the phrases a person with out-of-sync subtitles types find the timing row.
//
// The finder matches a phrase by substring, and this entry held single words: "subtitle timing" found it while "subtitle
// shift", "sync subtitles", "subtitle offset" and "subtitles earlier / later" found nothing. Those are the phrases
// somebody with subtitles a second out actually types. The palette is opened through the app's own Search chip.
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

  for (const q of ['subtitle shift', 'shift subtitles', 'sync subtitles', 'subtitle offset', 'subtitles earlier', 'subtitles later']) {
    const r = await search(q);
    assert.ok(r.n > 0, 'typing "' + q + '" finds something (' + r.n + ' rows)');
    assert.match(r.top, /^Subtitle sync \(timing\)/, 'and the timing row is the first result for "' + q + '": ' + r.top);
  }

  console.log('Round 9411: six out-of-sync phrases all return the timing row first');
  process.exit(0);
});
