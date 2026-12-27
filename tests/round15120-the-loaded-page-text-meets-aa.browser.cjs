// Guard: the page text meets WCAG AA with a video open, in both themes.
// Round 15120 (w4): the contrast guards (14898, 14919) read the page as it boots - 1,329 text nodes on the tree this was
// written on. Opening a source through the app's own file input puts 1,910 more on screen (3,239 in all, 2,758 controls
// against 804): the transport and its time label, play, cinema, lock, ambient light, the dock, the rotate and scan rows.
// That is the page a thumb touches while a video plays, and it was never measured. This is its own file rather than a
// second pass inside 14919 because a browser guard gets one budget in the gate, and doubling 14919's work passed it.
// The floor on the population is a floor, not the number measured today, so a control added to the page does not read red.
// Run with: node tests/round15120-the-loaded-page-text-meets-aa.browser.cjs
// GUARD-BUDGET 110
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, openSource }) => {
  const origin = await p.evaluate(() => location.origin);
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
    const bad = []; let counted = 0;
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
      counted += 1;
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
    return { bad: bad, counted: counted };
  });

  await p.setViewportSize({ width: 390, height: 900 });
  await p.goto(origin + '/?cb=lc15120', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.evaluate(() => { localStorage.removeItem('vp-resume.v1'); });
  const seen = {};
  for (const theme of ['light', 'dark']) {
    await p.evaluate((t) => { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', theme: t })); }, theme);
    await p.goto(origin + '/?cb=lc-' + theme, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(1200);
    const attr = await p.evaluate(() => document.documentElement.getAttribute('data-theme'));
    assert.ok(attr === theme || (theme === 'light' && attr === null), 'the app is in the ' + theme + ' theme: ' + JSON.stringify(attr));
    const info = await openSource();
    assert.ok(info && info.ready >= 2, 'the source opened: ' + JSON.stringify(info));
    await p.waitForTimeout(1000);
    const r = await sweep();
    seen[theme] = r;
    assert.ok(r.counted > 1500, 'the loaded walk measured the page in the ' + theme + ' theme: ' + r.counted + ' text nodes');
    assert.equal(r.bad.length, 0, 'every text node meets AA with a video open in the ' + theme + ' theme: ' + JSON.stringify(r.bad.slice(0, 6)));
  }
  console.log('ok - the loaded page text meets AA in both themes: ' + JSON.stringify({ light: seen.light.counted, dark: seen.dark.counted }));
});
