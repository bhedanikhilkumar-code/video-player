// Guard: the NEXT pill's own label meets WCAG AA in the light theme, and dark theme is not made worse.
// Run with: node tests/round14861-the-next-pill-is-readable.browser.cjs
// GUARD-BUDGET 150
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const origin = await p.evaluate(() => location.origin);
  const A = 'gggggggggg1';
  const lib = { favs: [], queue: [{ id: A, title: 'Next pill' }], hist: [], later: [], playlists: [] };
  const measure = () => p.evaluate((id) => {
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
    const pill = document.querySelector('#queueList li.lib-item[data-vid="' + id + '"] .q-next-pill');
    if (!pill) return null;
    const cs = getComputedStyle(pill);
    const fg = parse(cs.color), bg = stack(pill), f = over(fg, bg);
    const L1 = lum(f), L2 = lum(bg), hi = Math.max(L1, L2), lo = Math.min(L1, L2);
    const size = parseFloat(cs.fontSize), bold = parseInt(cs.fontWeight, 10) >= 700;
    const large = size >= 24 || (size >= 18.66 && bold);
    return { text: pill.textContent.trim(), ratio: Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100, size: size, large: large,
             fg: cs.color, bg: 'rgb(' + Math.round(bg.r) + ',' + Math.round(bg.g) + ',' + Math.round(bg.b) + ')', needed: large ? 3 : 4.5 };
  }, A);

  await p.setViewportSize({ width: 390, height: 900 });
  await p.goto(origin + '/?cb=gg1', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.evaluate((s) => { localStorage.setItem('vp-library.v1', JSON.stringify(s)); localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1 })); localStorage.removeItem('vp-resume.v1'); }, lib);
  await p.goto(origin + '/?cb=gg2', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(1600);

  const light = await measure();
  assert.ok(light, 'the NEXT pill is on the row');
  assert.ok(/next/i.test(light.text), 'the pill still says Next: ' + JSON.stringify(light.text));
  assert.ok(light.ratio >= light.needed, 'the NEXT pill meets AA (' + light.needed + ':1) in the light theme: ' + JSON.stringify(light));

  await p.evaluate(() => { document.documentElement.setAttribute('data-theme', 'dark'); });
  await p.waitForTimeout(400);
  const dark = await measure();
  assert.ok(dark && dark.ratio >= dark.needed, 'the NEXT pill still meets AA in the dark theme: ' + JSON.stringify(dark));

  console.log('ok - the NEXT pill is readable: ' + JSON.stringify({ light: light, dark: dark }));
});
