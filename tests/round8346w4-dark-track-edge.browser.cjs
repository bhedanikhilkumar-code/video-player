// Round 8346 (worker 4): in the dark theme the off-state switch track sat 1.44:1 against the card it sits on
// (track 56,54,63 on a 31,26,29 card). The thumb itself read clearly at 9.2:1, which is why round 8345 left this as a
// soft fail rather than a defect - but the track is the part that says the control is a switch and where its travel
// ends. With the track invisible, a low-vision person sees a floating white circle and cannot tell what it belongs to
// or which way is off.
//
// The fill cannot fix it: brightening the track to 3:1 against that card flattens the thumb from 9.2:1 to 3.9:1, and
// the thumb is the state indicator. So the edge carries the boundary - a 1px border-color at rgba(190,190,205,.55),
// which is the same device the high-contrast theme already uses on the thumb (a solid 2px ring) and the reason high
// contrast never appeared in the boundary finding.
//
// What this test measures: the most contrasting pixel in the 2px band along the top edge of the switch (the border,
// wherever rounding or a fractional box top put it) against the card 6px above it, and - so the fix cannot pass by
// flattening the thumb - the thumb against the track, the same region-mode measurement round 8345 uses.
//
// Before: edge 59,52,56 on card 31,26,29 = 1.52:1. After: edge 118,116,126 = 3.4:1, thumb still 9.2:1.
const assert = require('node:assert');

const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const ratio = (a, b) => { const la = lum(a), lb = lum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); };

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const fx = require('./vp-fixtures.cjs');
  const { decodePNG } = require('./w4-measure.cjs');

  const mode = (img, x0, y0, x1, y1) => {
    const seen = {}; let best = null, bestN = 0;
    for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) {
      if (x < 0 || y < 0 || x >= img.w || y >= img.h) continue;
      const v = img.px(x, y); const k = v.join(',');
      seen[k] = (seen[k] || 0) + 1;
      if (seen[k] > bestN) { bestN = seen[k]; best = v; }
    }
    return best;
  };

  const inView = async (sel) => {
    for (let i = 0; i < 3; i++) {
      await p.evaluate((s) => { const e = document.querySelector(s); if (e) e.scrollIntoView({ block: 'center', behavior: 'instant' }); }, sel);
      await p.waitForTimeout(300);
      const b = await p.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect();
        return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), vw: innerWidth, vh: innerHeight }; }, sel);
      if (b && b.y > 12 && b.y + b.h < b.vh - 4 && b.x > 2 && b.x + b.w < b.vw - 2) return b;
    }
    return null;
  };

  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, theme: 'dark' })); });
  await p.goto(origin + '?cb=r8346', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);
  await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
  await p.waitForTimeout(1400);
  await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.documentElement.classList.add('low-fx');
    document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(500);

  const rows = [];
  for (const id of ['#switchSpeak431', '#dlBulkMp3']) {
    const cur = await p.evaluate((s) => document.querySelector(s).checked, id);
    if (cur) { await p.evaluate((s) => document.querySelector(s).click(), id); await p.waitForTimeout(340); }
    const b = await inView(id);
    assert.ok(b, id + ': could not bring the switch into view');
    const img = decodePNG(await p.screenshot({ animations: 'disabled' }));
    const card = mode(img, b.x + Math.round(b.w * 0.3), b.y - 9, b.x + Math.round(b.w * 0.7), b.y - 4);
    // The border is the most contrasting row in the 2px band where the top edge landed; a fractional box top puts it
    // on either row, and picking the band's most contrasting row is what keeps that from reading as "no edge".
    let edge = null, edgeRatio = 0;
    for (let y = b.y - 1; y <= b.y + 2; y += 1) {
      const c = mode(img, b.x + Math.round(b.w * 0.3), y, b.x + Math.round(b.w * 0.7), y + 1);
      if (!c) continue;
      const r = ratio(c, card);
      if (r > edgeRatio) { edgeRatio = r; edge = c; }
    }
    const y0 = b.y + 8, y1 = b.y + b.h - 8;
    const thumb = mode(img, b.x + 4, y0, b.x + 21, y1);
    const track = mode(img, b.x + b.w - 11, y0, b.x + b.w - 4, y1);
    rows.push({ id, card, edge, edgeR: Math.round(edgeRatio * 100) / 100, thumb, track, thumbR: Math.round(ratio(thumb, track) * 100) / 100 });
  }

  for (const r of rows) console.log('  ' + r.id + ' edge ' + r.edge.join(',') + ' vs card ' + r.card.join(',') + ' = ' + r.edgeR.toFixed(2) + ':1; thumb ' + r.thumb.join(',') + ' vs track ' + r.track.join(',') + ' = ' + r.thumbR.toFixed(2) + ':1');
  const noEdge = rows.filter((r) => r.edgeR < 3).map((r) => r.id + ' edge ' + r.edgeR.toFixed(2) + ':1');
  const flat = rows.filter((r) => r.thumbR < 3).map((r) => r.id + ' thumb ' + r.thumbR.toFixed(2) + ':1');
  assert.deepStrictEqual(noEdge, [], 'the dark off track must show a 3:1 edge against the card');
  assert.deepStrictEqual(flat, [], 'the fix must not flatten the thumb against the track');
  console.log('PASS round 8346: dark off track edge >= 3:1 against the card and the thumb still >= 3:1 against the track - ' + rows.map((r) => r.edgeR.toFixed(2) + ':1 edge, ' + r.thumbR.toFixed(2) + ':1 thumb').join('; '));
  process.exit(0);
}).catch((e) => { console.error(e && e.message); process.exit(1); });
