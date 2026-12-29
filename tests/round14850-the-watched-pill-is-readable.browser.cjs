// Guard: the Watched pill's own text meets WCAG AA against the pill's own background.
// Run with: node tests/round14850-the-watched-pill-is-readable.browser.cjs
// GUARD-BUDGET 150
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const origin = await p.evaluate(() => location.origin);
  const A = 'kkkkkkkkkk1', B = 'kkkkkkkkkk2';
  const lib = { favs: [], queue: [{ id: B, title: 'Finished one' }],
    hist: [{ id: B, title: 'Finished one', ts: Date.now() - 9000, t: 0, dur: 60, done: true }], later: [], playlists: [] };
  const read = () => p.evaluate(() => {
    const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const n = m[1].split(',').map((x) => parseFloat(x)); return { r: n[0], g: n[1], b: n[2], a: n.length > 3 ? n[3] : 1 }; };
    const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
    const blend = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
    const bgOf = (el) => { let cur = el, acc = null; while (cur) { const c = parse(getComputedStyle(cur).backgroundColor); if (c && c.a > 0) { acc = acc ? blend(acc, c) : c; if (c.a === 1) return acc; } cur = cur.parentElement; } return acc || { r: 255, g: 255, b: 255, a: 1 }; };
    const out = [];
    const d = document.getElementById('histList'); if (d && d.closest('details')) d.closest('details').open = true;
    ['#queueList', '#histList'].forEach((sel) => {
      const badge = document.querySelector(sel + ' .watched-badge');
      if (!badge) { out.push({ where: sel, missing: true }); return; }
      const cs = getComputedStyle(badge);
      const fg = parse(cs.color), bg = bgOf(badge);
      const f = blend(fg, bg);
      const L1 = lum(f), L2 = lum(bg), hi = Math.max(L1, L2), lo = Math.min(L1, L2);
      const box = badge.getBoundingClientRect();
      out.push({ where: sel, text: badge.textContent.replace(/\s+/g, ' ').trim(), ratio: Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100,
                 fg: cs.color, bg: 'rgb(' + Math.round(bg.r) + ',' + Math.round(bg.g) + ',' + Math.round(bg.b) + ')',
                 size: parseFloat(cs.fontSize), visible: box.width > 0 && box.height > 0 });
    });
    return out;
  });

  await p.setViewportSize({ width: 390, height: 900 });
  await p.goto(origin + '/?cb=kk1', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.evaluate((s) => { localStorage.setItem('vp-library.v1', JSON.stringify(s)); localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1 })); localStorage.removeItem('vp-resume.v1'); }, lib);
  await p.goto(origin + '/?cb=kk2', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(1600);

  const seen = {};
  for (const w of [390, 320]) {
    await p.setViewportSize({ width: w, height: 900 });
    await p.waitForTimeout(300);
    const rows = await read();
    seen[w] = rows;
    rows.forEach((r) => {
      assert.ok(!r.missing, 'the watched pill is on the row at ' + w + 'px (' + r.where + ')');
      assert.ok(r.visible, 'the watched pill is visible at ' + w + 'px (' + r.where + ')');
      assert.ok(/Watched/.test(r.text), 'the pill still says Watched at ' + w + 'px: ' + JSON.stringify(r.text));
      assert.ok(r.ratio >= 4.5, 'the pill text meets AA (4.5:1) at ' + w + 'px (' + r.where + '): ' + JSON.stringify(r));
    });
  }
  console.log('ok - the watched pill is readable: ' + JSON.stringify(seen));
});
