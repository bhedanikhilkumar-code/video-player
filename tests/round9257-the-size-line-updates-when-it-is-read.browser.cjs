// Round 9257: the app-data size line repaints when it comes into view.
//
// The line only repainted when the library changed, so the writes that actually grow the app - notes, per-video memories,
// the palette's own stores - left it reading 4.1 KB while the app held 87 KB. A status number that lags the thing it
// measures is a wrong number, and this one is the only place a person can see how much the app is holding.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  const read = () => p.evaluate(() => (document.getElementById('dataSize') || {}).textContent || '');
  const kb = (text) => {
    const m = /App data on this device:\s*([\d.]+)\s*(KB|MB)/.exec(text || '');
    return m ? parseFloat(m[1]) * (m[2] === 'MB' ? 1024 : 1) : null;
  };

  const before = await read();
  assert.ok(kb(before) !== null, 'the line reads a size (' + JSON.stringify(before) + ')');

  // 87 KB of notes, written the way the app writes them, with no library change to repaint the line
  await p.evaluate(() => {
    const big = [];
    for (let i = 0; i < 200; i++) big.push({ t: 'note ' + i + ' ' + 'x'.repeat(400), x: i });
    localStorage.setItem('vp-tnotes306.v1', JSON.stringify(big));
  });

  // bring the line into view, which is when a person would read it
  await p.evaluate(() => {
    const el = document.getElementById('dataSize');
    el.scrollIntoView({ block: 'center' });
  });
  await p.waitForTimeout(700);

  const after = await read();
  assert.ok(kb(after) > kb(before) + 40, 'the line counts the notes once it is read (' + JSON.stringify([before, after]) + ')');

  console.log('PASS before=' + JSON.stringify(before) + ' after=' + JSON.stringify(after));
});
