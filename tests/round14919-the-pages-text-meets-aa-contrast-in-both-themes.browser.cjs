// Guard: every text node on the page meets WCAG AA in the light theme and in the dark one.
// Round 14919: the light sweep is 14898's; the dark theme was where the restore-point chip drew #1f4b40 on a
// near-black card at 1.75:1, so this one drives the app's own theme switch and sweeps both.
// Run with: node tests/round14919-the-pages-text-meets-aa-contrast-in-both-themes.browser.cjs
// GUARD-BUDGET 220
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const origin = await p.evaluate(() => location.origin);
  const A = 'cccccccccc7', B = 'cccccccccc6';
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
        bad.push({ cls: (el.className || '').toString().split(' ').slice(0, 2).join('.').slice(0, 26), id: el.id || null,
                   text: el.textContent.replace(/\s+/g, ' ').trim().slice(0, 24), ratio: ratio, size: size,
                   fg: cs.color, bg: 'rgb(' + Math.round(bg.r) + ',' + Math.round(bg.g) + ',' + Math.round(bg.b) + ')' });
      }
    });
    return bad;
  });

  await p.setViewportSize({ width: 390, height: 900 });
  await p.goto(origin + '/?cb=dc1', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.evaluate((s) => { localStorage.setItem('vp-library.v1', JSON.stringify(s)); localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1 })); localStorage.removeItem('vp-resume.v1'); }, lib);

  const seen = {};
  for (const theme of ['light', 'dark']) {
    await p.evaluate((t) => { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', theme: t })); }, theme);
    await p.goto(origin + '/?cb=dc-' + theme, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(1700);
    await p.evaluate(() => { const d = document.getElementById('histList'); const c = d ? d.closest('details') : null; if (c) c.open = true; });
    await p.waitForTimeout(300);
    const attr = await p.evaluate(() => document.documentElement.getAttribute('data-theme'));
    assert.ok(attr === theme || (theme === 'light' && attr === null), 'the app is in the ' + theme + ' theme: ' + JSON.stringify(attr));
    const bad = await sweep();
    seen[theme] = bad;
    assert.equal(bad.length, 0, 'every text node meets AA in the ' + theme + ' theme: ' + JSON.stringify(bad.slice(0, 6)));
  }
  console.log('ok - the page text meets AA in both themes: ' + JSON.stringify({ light: seen.light.length, dark: seen.dark.length }));
});
