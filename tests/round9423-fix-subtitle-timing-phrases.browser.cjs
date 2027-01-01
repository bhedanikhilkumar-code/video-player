// Round 9423: the words for subtitles that do not match the video find the timing row.
//
// Round 9411 gave that row the phrases for being out of sync ("subtitle shift", "sync subtitles"). The words a person
// uses when it is broken rather than when they know the fix - "fix subtitle timing", "subtitle timing wrong",
// "subtitle delay", "captions out of sync", "subtitles are late", "subtitle lag" - all returned nothing on main.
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

  for (const q of ['fix subtitle timing', 'subtitle timing wrong', 'subtitle delay', 'adjust subtitle timing',
                   'captions out of sync', 'subtitle sync problem', 'subtitles are late', 'subtitles early',
                   'subtitle lag', 'make subtitles match the video', 'subtitle timing off']) {
    const r = await search(q);
    assert.ok(r.n > 0, 'typing "' + q + '" finds something (' + r.n + ' rows)');
    assert.match(r.top, /^Subtitle sync \(timing\)/, 'and the timing row is the first result for "' + q + '": ' + r.top);
  }

  console.log('Round 9423: eleven broken-timing phrases return the timing row first');
  process.exit(0);
});
