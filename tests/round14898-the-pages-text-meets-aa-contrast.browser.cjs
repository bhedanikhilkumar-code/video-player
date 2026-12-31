// Guard: every text node on the page meets WCAG AA contrast at 320 and 390 wide.
// Round 14898 pins the sweep that found the Watched pill (14850) and the NEXT pill (14861), so a new colour cannot
// land below AA without a test saying so.
// Run with: node tests/round14898-the-pages-text-meets-aa-contrast.browser.cjs
// GUARD-BUDGET 200
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const origin = await p.evaluate(() => location.origin);
  const A = 'cccccccccc9', B = 'cccccccccc8';
  const lib = { favs: [], queue: [{ id: A, title: 'Contrast pin video' }],
    hist: [{ id: A, title: 'Contrast pin video', ts: Date.now() - 5000, t: 30, dur: 60, done: false },
           { id: B, title: 'A finished one', ts: Date.now() - 9000, t: 0, dur: 60, done: true }], later: [], playlists: [] };

  const sweep = () => p.evaluate(() => {
    const parse = (c) => {
      let m = c.match(/rgba?\(([^)]+)\)/);
      if (m) { const n = m[1].split(',').map((x) => parseFloat(x)); return { r: n[0], g: n[1], b: n[2], a: n.length > 3 ? n[3] : 1 }; }
      m = c.match(/color\(srgb ([^)]+)\)/);
      if (m) { const parts = m[1].replace('/', ' ').trim().split(/\s+/).map((x) => parseFloat(x)); return { r: parts[0] * 255, g: parts[1] * 255, b: parts[2] * 255, a: parts.length > 3 ? parts[3] : 1 }; }
      return null;
    };
    const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
    const over = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
    // the page's own backdrop, then every translucent layer above it, bottom up - a gradient backdrop counts as its base colour
    const pageBg = () => { for (const el of [document.documentElement, document.body]) { const c = parse(getComputedStyle(el).backgroundColor); if (c && c.a === 1) return c; } return { r: 255, g: 255, b: 255, a: 1 }; };
    const stack = (el) => {
      const layers = []; let cur = el;
      while (cur) { const c = parse(getComputedStyle(cur).backgroundColor); if (c && c.a > 0) layers.push(c); cur = cur.parentElement; }
      let out = pageBg();
      for (let i = layers.length - 1; i >= 0; i--) out = over(layers[i], out);
      return out;
    };
    const bad = [];
    document.querySelectorAll('body *').forEach((el) => {
      if (['SCRIPT', 'STYLE', 'SVG', 'PATH', 'IMG', 'VIDEO', 'CANVAS', 'INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return;
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!own) return;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return;
      if (el.closest('.sr-only') || el.classList.contains('sr-only')) return;
      const box = el.getBoundingClientRect();
      if (box.width < 1 || box.height < 1) return;
      const fg = parse(cs.color); if (!fg || fg.a === 0) return;
      const bg = stack(el), f = over(fg, bg);
      const L1 = lum(f), L2 = lum(bg), hi = Math.max(L1, L2), lo = Math.min(L1, L2);
      const size = parseFloat(cs.fontSize), bold = parseInt(cs.fontWeight, 10) >= 700;
      const large = size >= 24 || (size >= 18.66 && bold);
      const ratio = Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
      if (ratio < (large ? 3 : 4.5)) {
        bad.push({ cls: (el.className || '').toString().split(' ').slice(0, 2).join('.').slice(0, 28), tag: el.tagName.toLowerCase(),
                   text: el.textContent.replace(/\s+/g, ' ').trim().slice(0, 26), ratio: ratio, size: size,
                   fg: cs.color, bg: 'rgb(' + Math.round(bg.r) + ',' + Math.round(bg.g) + ',' + Math.round(bg.b) + ')' });
      }
    });
    return bad;
  });

  await p.setViewportSize({ width: 390, height: 900 });
  await p.goto(origin + '/?cb=cp1', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.evaluate((s) => { localStorage.setItem('vp-library.v1', JSON.stringify(s)); localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1 })); localStorage.removeItem('vp-resume.v1'); }, lib);
  await p.goto(origin + '/?cb=cp2', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(1700);
  await p.evaluate(() => { const d = document.getElementById('histList'); const c = d ? d.closest('details') : null; if (c) c.open = true; });

  const seen = {};
  for (const w of [390, 320]) {
    await p.setViewportSize({ width: w, height: 900 });
    await p.waitForTimeout(400);
    const bad = await sweep();
    seen[w] = bad;
    assert.equal(bad.length, 0, 'every text node meets AA at ' + w + 'px: ' + JSON.stringify(bad.slice(0, 6)));
  }
  console.log('ok - the page text meets AA at 390 and 320: ' + JSON.stringify({ failures: seen[390].length + seen[320].length }));
});
