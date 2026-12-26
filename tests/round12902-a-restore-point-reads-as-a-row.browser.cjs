// Round 12902 (w3-storage): a restore point is a row you can see the edges of and tap.
//
// Before this round the rows were a bare flex line: no padding, no radius, no border, a transparent background, and a
// button the same size as the one beside it. The test reads the rendered row rather than the stylesheet: the numbers
// below are what the browser computes for a real row in the restore-point card.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    const pts = [0, 1, 2].map(i => ({ ts: Date.now() - i * 3600000, kind: 'manual', d: { queue: [], favs: [], later: [], playlists: [] } }));
    localStorage.setItem('vp-restorepoints.v1', JSON.stringify(pts));
  });
  await boot();
  await p.evaluate(() => { const d = document.getElementById('restoreCard'); if (d) d.open = true; });
  await p.waitForTimeout(400);
  const out = await p.evaluate(() => {
    const row = document.querySelector('#rpRows .row');
    if (!row) return { missing: true };
    const cs = getComputedStyle(row);
    const btn = row.querySelector('button');
    const bcs = btn ? getComputedStyle(btn) : null;
    const r = row.getBoundingClientRect();
    return {
      padTop: cs.paddingTop, padLeft: cs.paddingLeft, radius: cs.borderRadius,
      borderWidth: cs.borderTopWidth, bg: cs.backgroundColor,
      transition: cs.transitionProperty, btnMinHeight: bcs ? bcs.minHeight : null,
      height: Math.round(r.height)
    };
  });
  assert.ok(!out.missing, 'the restore-point card has a row to read');
  assert.equal(out.padTop, '10px', 'the row has its own padding; it reads ' + out.padTop);
  assert.equal(out.padLeft, '12px', 'and the same on the left; it reads ' + out.padLeft);
  assert.equal(out.radius, '14px', 'the row has its own corners; it reads ' + out.radius);
  assert.equal(out.borderWidth, '1px', 'and an edge you can see; it reads ' + out.borderWidth);
  assert.notEqual(out.bg, 'rgba(0, 0, 0, 0)', 'and a surface behind it; it reads ' + out.bg);
  assert.match(out.transition, /background/, 'the row eases between states rather than snapping; it reads ' + out.transition);
  assert.equal(out.btnMinHeight, '34px', 'and its buttons are a tap target; the button reads ' + out.btnMinHeight);
  // The reduced-motion drop belongs to the page, not to this card: index.html carries the policy, and a mutation that
  // removed the card's own copy of it still read 0s. So this asserts the policy reaches this row - a rule that stopped
  // applying, or a rule that set its own transition with !important, would fail it - and it is not evidence that this
  // round added the drop. Stated here because a guard whose provenance is unclear gets trusted for the wrong thing.
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.waitForTimeout(150);
  const rm = await p.evaluate(() => {
    const row = document.querySelector('#rpRows .row');
    const cs = getComputedStyle(row);
    return { dur: cs.transitionDuration, prop: cs.transitionProperty };
  });
  assert.equal(rm.dur, '0s', 'with reduced motion asked for, the row does not ease at all; it reads ' + rm.dur + ' over ' + rm.prop);
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  assert.deepEqual(errors, []);
  console.log('PASS a restore point reads as a row: pad ' + out.padTop + '/' + out.padLeft + ', radius ' + out.radius + ', border ' + out.borderWidth + ', tap ' + out.btnMinHeight + ', height ' + out.height + 'px');
}).catch(error => { console.error(error); process.exitCode = 1; });
