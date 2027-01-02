// Round 17748: the playlist row's Videos chip paints the same icon on every repaint.
//
// Measured on main: the chip is painted with the film emoji and the app's emoji-to-SVG sweep turns it into an icon, but a
// repaint writes the emoji back - right after the chip is pressed the row shows the raw glyph again (a missing-glyph box on
// a device without an emoji font) until the next sweep. The chip now finishes itself in the same breath.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const chipState = (p) => p.evaluate(() => {
  const c = document.querySelector('.plv-chip');
  if (!c) return null;
  return {
    text: c.textContent,
    icons: c.querySelectorAll('.vp-ic').length,
    svg: c.querySelectorAll('svg').length,
    emoji: /\uD83C\uDFAC/.test(c.textContent || ''),
    expanded: c.getAttribute('aria-expanded'),
    label: c.getAttribute('aria-label'),
  };
});

// rule 39: poll every 200 ms for 3 s, so a glyph that flashes for a frame is caught
const poll = async (p, ms) => {
  const seen = [];
  const end = Date.now() + ms;
  while (Date.now() < end) {
    await p.waitForTimeout(200);
    const s = await chipState(p);
    if (s) seen.push({ emoji: s.emoji, icons: s.icons, expanded: s.expanded });
  }
  return seen;
};

module.exports = harness(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true, langPick360: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], queuePos: 0, favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { id: 'plA', name: 'Alpha list', items: [{ id: 'a1abcdefghi', title: 'A one' }, { id: 'a2abcdefghi', title: 'A two' }] },
    ]));
  });
  await boot();
  await p.waitForTimeout(2600);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(1500);

  const before = await chipState(p);
  assert.ok(before, 'premise: the playlist row has its Videos chip');
  assert.strictEqual(before.icons, 1, 'premise: the settled chip shows the icon: ' + JSON.stringify(before));
  assert.strictEqual(before.emoji, false, 'premise: and no raw emoji: ' + JSON.stringify(before));

  // opening the chip repaints it: the glyph must never come back, not even for a frame
  await p.locator('.plv-chip').first().click();
  const duringOpen = await poll(p, 2400);
  assert.ok(duringOpen.length >= 8, 'premise: the chip was sampled while it opened');
  assert.deepStrictEqual(duringOpen.filter((s) => s.emoji), [], 'no raw emoji on any sample while the chip opened: ' + JSON.stringify(duringOpen));
  assert.deepStrictEqual(duringOpen.filter((s) => s.icons !== 1), [], 'the icon is there on every sample: ' + JSON.stringify(duringOpen));

  // closing it repaints again
  await p.locator('.plv-chip').first().click();
  const duringClose = await poll(p, 2400);
  assert.deepStrictEqual(duringClose.filter((s) => s.emoji), [], 'no raw emoji on any sample while the chip closed: ' + JSON.stringify(duringClose));

  const after = await chipState(p);
  assert.strictEqual(after.icons, 1, 'the closed chip still shows the icon: ' + JSON.stringify(after));
  assert.strictEqual(after.emoji, false, 'and still no raw emoji: ' + JSON.stringify(after));
  assert.strictEqual(after.expanded, 'false', 'and it is closed: ' + JSON.stringify(after));

  console.log('PASS the playlist chip paints its icon on every repaint, never the raw glyph');
}).catch(e => { console.error(e); process.exitCode = 1; });
