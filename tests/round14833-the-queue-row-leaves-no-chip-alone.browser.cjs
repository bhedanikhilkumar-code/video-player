// Guard: on the narrowest phones the queue row's controls fill the line instead of leaving one chip alone.
// Run with: node tests/round14833-the-queue-row-leaves-no-chip-alone.browser.cjs
// GUARD-BUDGET 150
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const origin = await p.evaluate(() => location.origin);
  const A = 'wwwwwwwwww1';
  const lib = { favs: [], queue: [{ id: A, title: 'A rather long video title that keeps going for a while' }], hist: [], later: [], playlists: [] };
  const lines = (id) => p.evaluate((vid) => {
    const li = document.querySelector('#queueList li.lib-item[data-vid="' + vid + '"]');
    if (!li) return null;
    const parts = [...li.children].filter((c) => c.getBoundingClientRect().height > 0);
    const byTop = {};
    parts.forEach((c) => {
      const top = Math.round(c.getBoundingClientRect().top);
      byTop[top] = byTop[top] || [];
      byTop[top].push({ cls: (c.className || '').toString().split(' ')[0], w: Math.round(c.getBoundingClientRect().width) });
    });
    return Object.keys(byTop).map(Number).sort((a, b) => a - b).map((t) => byTop[t]);
  }, id);

  await p.setViewportSize({ width: 390, height: 900 });
  await p.goto(origin + '/?cb=ww1', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.evaluate((s) => { localStorage.setItem('vp-library.v1', JSON.stringify(s)); localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1 })); localStorage.removeItem('vp-resume.v1'); }, lib);
  await p.goto(origin + '/?cb=ww2', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(1600);

  const seen = {};
  for (const w of [320, 360, 390, 1280]) {
    await p.setViewportSize({ width: w, height: 900 });
    await p.waitForTimeout(300);
    const rows = await lines(A);
    assert.ok(rows, 'the queue row is on the page at ' + w + 'px');
    seen[w] = rows.map((l) => l.map((c) => c.cls));
    // the row's own header and the trailing age line are not the control lines
    const control = rows.slice(1, rows.length - 1);
    const lonely = control.filter((l) => l.length === 1 && l[0].cls === 'chip');
    assert.equal(lonely.length, 0, 'at ' + w + 'px no control line holds a single chip: ' + JSON.stringify(seen[w]));
  }
  // and the five chips still share one line where they fit, so the fix did not push them apart
  const wide = seen[390].filter((l) => l.filter((c) => c === 'chip').length >= 4);
  assert.equal(wide.length, 1, 'at 390px the five chips still share one line: ' + JSON.stringify(seen[390]));

  console.log('ok - the row leaves no chip alone: ' + JSON.stringify(seen));
});
