// Guard: the pin chip in a library row is readable, and still looks like the quiet chip it is.
// Round 15032 (w4): the chip was drawn at .6 opacity, so its glyph measured 4.33:1 against the row - under AA's 4.5,
// and a control that faint reads as disabled while it is clickable. The guard folds the element's own opacity into the
// colour before it measures, because a chip's fade composites its glyph too.
// Run with: node tests/round15032-the-pin-chip-is-readable.browser.cjs
// GUARD-BUDGET 110
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const origin = await p.evaluate(() => location.origin);
  const lib = { favs: [], queue: [{ id: 'pppppppppp1', title: 'Pin chip row', t: 5, dur: 60, done: false }], hist: [], later: [], playlists: [] };

  const read = () => p.evaluate(() => {
    const parse = (c) => { let m = (c || '').match(/rgba?\(([^)]+)\)/); if (m) { const n = m[1].split(',').map(Number); return { r: n[0], g: n[1], b: n[2], a: n.length > 3 ? n[3] : 1 }; } m = (c || '').match(/color\(srgb ([^)]+)\)/); if (m) { const q = m[1].replace('/', ' ').trim().split(/\s+/).map(Number); return { r: q[0] * 255, g: q[1] * 255, b: q[2] * 255, a: q.length > 3 ? q[3] : 1 }; } return null; };
    const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
    const over = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
    const ratio = (a, b) => { const L1 = lum(a), L2 = lum(b), hi = Math.max(L1, L2), lo = Math.min(L1, L2); return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100; };
    const pageBg = () => { for (const el of [document.documentElement, document.body]) { const c = parse(getComputedStyle(el).backgroundColor); if (c && c.a === 1) return c; } return { r: 255, g: 255, b: 255, a: 1 }; };
    const stack = (el) => { const l = []; let cur = el; while (cur) { const c = parse(getComputedStyle(cur).backgroundColor); if (c && c.a > 0) l.push(c); cur = cur.parentElement; } let out = pageBg(); for (let i = l.length - 1; i >= 0; i--) out = over(l[i], out); return out; };
    const opacityOf = (el) => { let o = 1, cur = el; while (cur && cur !== document.documentElement) { o *= parseFloat(getComputedStyle(cur).opacity || '1'); cur = cur.parentElement; } return o; };
    const chips = [...document.querySelectorAll('#queueList li.lib-item .pin-chip')];
    const out = chips.map((el) => {
      const cs = getComputedStyle(el), bg = stack(el), raw = parse(cs.color);
      const a = opacityOf(el);
      if (!raw) return { ratio: null, opacity: a, text: (el.textContent || '').trim().slice(0, 8) };
      const fg = over({ r: raw.r, g: raw.g, b: raw.b, a: raw.a * a }, bg);
      return { ratio: ratio(fg, bg), opacity: Math.round(a * 100) / 100, text: (el.textContent || '').trim().slice(0, 8), w: Math.round(el.getBoundingClientRect().width), h: Math.round(el.getBoundingClientRect().height) };
    });
    return { count: chips.length, rows: document.querySelectorAll('#queueList li.lib-item').length, chips: out };
  });

  await p.addInitScript(() => {
    try {
      const m = (location.search || '').match(/[?&]seed=([^&]+)/);
      if (!m) return;
      const o = JSON.parse(decodeURIComponent(m[1]));
      localStorage.setItem('vp-prefs.v1', JSON.stringify(o.prefs));
      localStorage.setItem('vp-library.v1', JSON.stringify(o.lib));
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1 }));
      localStorage.removeItem('vp-resume.v1');
    } catch (e) {}
  });

  const boot = async (cb, theme, w) => {
    const seed = encodeURIComponent(JSON.stringify({ prefs: { lang: 'en', theme }, lib }));
    await p.setViewportSize({ width: w, height: 900 });
    await p.goto(origin + '/?cb=' + cb + '&seed=' + seed, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForSelector('#queueList li.lib-item .pin-chip', { timeout: 15000 });
    await p.waitForTimeout(250);
  };

  for (const theme of ['light', 'dark']) {
    for (const w of [390, 320]) {
      await boot('pc-' + theme + w, theme, w);
      const r = await read();
      assert.ok(r.count >= 1, 'the row carries its pin chip (' + theme + '/' + w + '): ' + JSON.stringify(r));
      r.chips.forEach((c) => {
        assert.ok(c.ratio !== null && c.ratio >= 4.5, 'the pin chip is readable in ' + theme + ' at ' + w + ': ' + JSON.stringify(c));
      });
      // and it is still the quiet chip: muted, not painted at full strength
      assert.ok(r.chips.every((c) => c.opacity <= 0.8 && c.opacity > 0.5), 'the chip is still muted, not shouted: ' + JSON.stringify(r.chips));
      // a control a person taps is at least 24x24
      assert.ok(r.chips.every((c) => c.w >= 24 && c.h >= 24), 'the chip is a target: ' + JSON.stringify(r.chips));
    }
  }
  console.log('ok - the pin chip is readable at AA in both themes at 390 and 320, still muted, still a target');
});
