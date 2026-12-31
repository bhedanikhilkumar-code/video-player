// Round 9422: "load video" finds the box a video is loaded in, not the glow on its edge.
//
// The finder matches a phrase by substring, and "load video" was carried in the keywords of "Ready glow" - the row
// about the ring drawn round the link box while a pasted link waits. So the phrase a person types to load a video
// opened a row about a decoration, and "load a video", "open a video", "paste a video link" and "play a link" found
// nothing at all. The words for loading a video belong to the row that loads one.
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
      return { n: rows.length, tops: rows.slice(0, 4).map((r) => r.textContent.replace(/[☆\s]+/g, ' ').trim()) };
    });
  };

  for (const q of ['load video', 'load a video', 'open a video', 'paste a video link', 'play a link', 'load a link']) {
    const r = await search(q);
    assert.ok(r.n > 0, 'typing "' + q + '" finds something (' + r.n + ' rows)');
    assert.match(r.tops[0], /^Drop a YouTube link/, 'and the link box is the first result for "' + q + '": ' + r.tops[0]);
    assert.ok(r.tops.every((t) => !/^Ready glow/.test(t)), 'and the glow row is not offered for "' + q + '": ' + JSON.stringify(r.tops));
  }

  console.log('Round 9422: six load-a-video phrases return the link box first');
  process.exit(0);
});
