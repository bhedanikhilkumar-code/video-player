// GUARD-BUDGET: 45 s - two files loaded, then the same rows measured at 390, 320 and 160 px (200% zoom on a 320 phone).
// Failing-first: on the tree before the change the row's file name is squeezed to about one character per line at 160 px -
// name clientWidth 12 px and a row 636 px tall - so the first assertion stops at "the name keeps room to be read".
// Round 13448 (w19), from main: the per-row size that round 13440 added took its width from the name at 200% zoom, which is
// the width the name has nothing else to give. The row wraps instead, so the size sits under the name rather than beside it
// when there is no room for both, and nothing changes at 390 or 320 px where both already fit.
const assert = require('node:assert/strict');
const video = require('./round548-video-fixture.cjs');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.addInitScript(() => { window.vpConfirm = () => Promise.resolve(true); });
  await boot();
  const small = video();
  const big = { name: 'A very long clip name that goes on and on (1080p).mp4', mimeType: 'video/mp4',
                buffer: Buffer.concat([small.buffer, Buffer.alloc(3 * 1024 * 1024)]) };
  await p.locator('#lpFile').setInputFiles([small, big]);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(800);

  const measure = () => p.evaluate(() => ({
    rows: [...document.querySelectorAll('#lpQueue li .row')].map(r => {
      const name = r.querySelector('.file-name');
      const size = r.querySelector('.file-size');
      return { rowCW: r.clientWidth, rowSW: r.scrollWidth,
               nameCW: name ? name.clientWidth : 0,
               sizeCW: size ? size.clientWidth : 0,
               sizeText: size ? size.innerText.trim() : null,
               rowH: Math.round(r.getBoundingClientRect().height) };
    }),
    docSW: document.documentElement.scrollWidth,
    docCW: document.documentElement.clientWidth,
  }));

  // 200% zoom on a 320 px phone is a 160 px viewport, the width round 8311 drives.
  await p.setViewportSize({ width: 160, height: 800 });
  await p.waitForTimeout(500);
  const zoomed = await measure();
  // The floor is the thing that stops this coming back, so it is asserted as a number and as the rule behind it: 8ch of
  // this font is about 56 px, and a change that lowers the floor fails here rather than passing quietly.
  const floor = await p.evaluate(() => {
    const name = document.querySelector('#lpQueue li .file-name');
    const cs = name ? getComputedStyle(name) : null;
    return { minWidth: cs ? cs.minWidth : null, fontPx: cs ? parseFloat(cs.fontSize) : null };
  });
  const floorPx = floor.minWidth ? parseFloat(floor.minWidth) : 0;
  assert.ok(floorPx >= 56, 'the name keeps its floor as a number (the 8ch rule resolves to 62.3 px here): ' + JSON.stringify(floor));
  for (const r of zoomed.rows) {
    assert.ok(r.nameCW >= 56, 'the name keeps room to be read at 200% zoom (>= 56 px of its 8ch floor): ' + JSON.stringify(r));
    assert.ok(r.rowH <= 260, 'the row stays a row at 200% zoom rather than a column of letters: ' + JSON.stringify(r));
    assert.equal(r.rowSW, r.rowCW, 'the row does not overflow at 200% zoom: ' + JSON.stringify(r));
    assert.match(r.sizeText || '', /\d/, 'the size is still there at 200% zoom: ' + JSON.stringify(r));
  }
  assert.equal(zoomed.docSW, zoomed.docCW, 'the page does not scroll sideways at 200% zoom: ' + JSON.stringify(zoomed));

  // And the widths it already passed: nothing moved where both already fit.
  for (const width of [320, 390]) {
    await p.setViewportSize({ width, height: 800 });
    await p.waitForTimeout(400);
    const m = await measure();
    for (const r of m.rows) {
      assert.equal(r.rowSW, r.rowCW, 'the row still fits at ' + width + ' px: ' + JSON.stringify(r));
      assert.ok(r.nameCW >= 100, 'the name still has its room at ' + width + ' px: ' + JSON.stringify(r));
      assert.match(r.sizeText || '', /\d/, 'the size is still there at ' + width + ' px: ' + JSON.stringify(r));
    }
    assert.equal(m.docSW, m.docCW, 'the page does not scroll sideways at ' + width + ' px: ' + JSON.stringify(m));
  }

  console.log('at 200% zoom the file name keeps its room and the size sits under it, and 320 and 390 are unchanged');
});
