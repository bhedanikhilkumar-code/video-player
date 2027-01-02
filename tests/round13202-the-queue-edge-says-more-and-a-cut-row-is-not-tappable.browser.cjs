// Round 13202 (worker 8): the local player's file queue cut a row to a 12px sliver at its bottom edge and that sliver was
// live. Measured at 360x640 with seven files: #lpQueue 294x240 at y 360..600, clientHeight 240, scrollHeight 790, rows
// 106px each (long names wrap to two lines at 294 wide, gap 8), visible heights 106, 106, 12, negative - and
// elementFromPoint at the sliver's centre returned "chip", so a tap on 12 invisible pixels switched the file being played.
// Nothing on screen said the list scrolled. The same reading after scrolling to the bottom: the row cut at the top edge was
// 12px and equally live.
// Asserted here: with more below, the queue carries data-more-below and its mask actually fades the bottom edge; the row the
// box cuts short of a touch target carries data-lp-cut and does NOT answer a tap at its visible centre, while a whole row in
// the same box still answers its own centre; and at the bottom of the list the state flips - data-more-above, no
// data-more-below, and the row cut at the TOP edge is the one that no longer answers.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 360, height: 640 });
  await boot();
  const fx = require('./round799-sqrt-fixture.cjs');
  const files = [];
  for (let i = 1; i <= 7; i++) { const f = fx(); files.push({ name: 'track-' + i + '-a-rather-long-file-name.wav', mimeType: 'audio/wav', buffer: f.buffer || f }); }
  await p.locator('#lpFile').setInputFiles(files);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 30000 });
  await p.evaluate(() => document.getElementById('lpQueueWrap').scrollIntoView({ block: 'center' }));
  const read = async (label) => {
    for (let i = 0; i < 4; i++) await p.waitForTimeout(200);
    const m = await p.evaluate(() => {
      const q = document.getElementById('lpQueue');
      const box = q.getBoundingClientRect();
      const x = Math.round(box.left + box.width / 2);
      const rows = Array.from(q.children).map((el, i) => {
        const b = el.getBoundingClientRect();
        const top = Math.max(b.top, box.top), bot = Math.min(b.bottom, box.bottom);
        const seen = Math.round(bot - top);
        const hit = seen > 0 ? document.elementFromPoint(x, Math.round((top + bot) / 2)) : null;
        return { i, h: Math.round(b.height), seen, cut: el.hasAttribute('data-lp-cut'),
          hitId: hit ? (hit.id || hit.className || hit.tagName) : null, hitIsRow: !!(hit && (hit === el || el.contains(hit))) };
      });
      const cs = getComputedStyle(q);
      return { above: q.hasAttribute('data-more-above'), below: q.hasAttribute('data-more-below'),
        mask: (cs.maskImage || cs.webkitMaskImage || 'none').slice(0, 40), clientH: q.clientHeight, scrollH: q.scrollHeight,
        scrollTop: Math.round(q.scrollTop), rows };
    });
    console.log(label + ' ' + JSON.stringify(m));
    return m;
  };
  const a = await read('A top');
  const cutA = a.rows.filter((r) => r.seen > 0 && r.seen < Math.min(44, r.h));
  const wholeA = a.rows.filter((r) => r.seen >= Math.min(44, r.h));
  assert.ok(cutA.length >= 1, 'no row is cut at the bottom edge, so this guard would measure nothing - ' + JSON.stringify(a.rows.map((r) => r.seen)));
  assert.ok(wholeA.length >= 1, 'no whole row is visible, so the positive control is missing - ' + JSON.stringify(a.rows.map((r) => r.seen)));
  const cutRowA = cutA[0];
  assert.ok(!cutRowA.hitIsRow, 'a tap on the ' + cutRowA.seen + 'px sliver of row ' + cutRowA.i + ' still opens that file - it hit ' + cutRowA.hitId);
  assert.ok(cutRowA.cut, 'the row cut to ' + cutRowA.seen + 'px is not marked as cut, so it is still tappable - row ' + cutRowA.i);
  assert.ok(a.below, 'the queue does not say there is more below it - data-more-below ' + a.below);
  assert.ok(!a.above, 'the queue says there is more above it while it sits at the top - data-more-above ' + a.above);
  assert.ok(/gradient/.test(a.mask), 'the queue carries no fade at all - mask ' + a.mask);
  assert.ok(wholeA[0].hitIsRow, 'a whole row no longer answers its own centre - the fix broke the list instead of the sliver - row ' + wholeA[0].i + ' hit ' + wholeA[0].hitId);
  await p.evaluate(() => { const q = document.getElementById('lpQueue'); q.scrollTop = q.scrollHeight; });
  const b = await read('B bottom');
  const cutB = b.rows.filter((r) => r.seen > 0 && r.seen < Math.min(44, r.h));
  const wholeB = b.rows.filter((r) => r.seen >= Math.min(44, r.h));
  assert.ok(cutB.length >= 1, 'at the bottom of the list no row is cut at the top edge - ' + JSON.stringify(b.rows.map((r) => r.seen)));
  assert.ok(b.above, 'at the bottom of the list the queue does not say there is more above it - data-more-above ' + b.above);
  assert.ok(!b.below, 'at the bottom of the list the queue still says there is more below it - data-more-below ' + b.below);
  assert.ok(cutB[0].cut, 'the row cut at the top edge is not marked as cut - row ' + cutB[0].i);
  assert.ok(!cutB[0].hitIsRow, 'a tap on the ' + cutB[0].seen + 'px sliver at the top edge still opens that file - it hit ' + cutB[0].hitId);
  assert.ok(wholeB.length && wholeB[wholeB.length - 1].hitIsRow, 'the last whole row does not answer its own centre at the bottom of the list');
  await p.screenshot({ path: '/downloads/lpqueue-edges.png' });
  console.log('PASS the queue fades the edge it can scroll towards, and a row cut short of a touch target no longer takes the tap');
});
