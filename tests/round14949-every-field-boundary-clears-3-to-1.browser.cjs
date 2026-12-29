// Guard: every field's own boundary clears 3:1 in both themes, through the --field-line token.
// Round 14949 (w4): before it, the link row's border measured 1.28:1 in the light theme and 1.89:1 in the dark one,
// and every other field used the hairline. The population is every input, select and textarea the browser does not draw
// itself, minus the disabled ones (WCAG exempts those), at 390 and 320 wide, in both themes.
// Run with: node tests/round14949-every-field-boundary-clears-3-to-1.browser.cjs
// GUARD-BUDGET 160
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const origin = await p.evaluate(() => location.origin);
  const lib = { favs: [], queue: [{ id: 'aaaaaaaaaa1', title: 'Field line guard one' }],
    hist: [{ id: 'aaaaaaaaaa2', title: 'Field line guard two', ts: Date.now() - 5000, t: 30, dur: 60, done: false }], later: [], playlists: [] };

  const sweep = () => p.evaluate(() => {
    const parse = (c) => { const m = (c || '').match(/rgba?\(([^)]+)\)/); if (!m) return null; const n = m[1].split(',').map(Number); return { r: n[0], g: n[1], b: n[2], a: n.length > 3 ? n[3] : 1 }; };
    const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
    const over = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
    const pageBg = () => { for (const el of [document.documentElement, document.body]) { const c = parse(getComputedStyle(el).backgroundColor); if (c && c.a === 1) return c; } return { r: 255, g: 255, b: 255, a: 1 }; };
    const stack = (el) => { const l = []; let cur = el.parentElement; while (cur) { const c = parse(getComputedStyle(cur).backgroundColor); if (c && c.a > 0) l.push(c); cur = cur.parentElement; } let out = pageBg(); for (let i = l.length - 1; i >= 0; i--) out = over(l[i], out); return out; };
    const ratio = (a, b) => { const L1 = lum(a), L2 = lum(b), hi = Math.max(L1, L2), lo = Math.min(L1, L2); return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100; };
    const rgb = (c) => 'rgb(' + Math.round(c.r) + ',' + Math.round(c.g) + ',' + Math.round(c.b) + ')';
    const token = getComputedStyle(document.documentElement).getPropertyValue('--field-line').trim();
    const bad = [], seen = [];
    document.querySelectorAll('input, select, textarea').forEach((el) => {
      const cs = getComputedStyle(el);
      if (['checkbox', 'radio', 'range', 'file', 'color', 'hidden'].includes(el.type)) return; // the browser draws these
      if (el.disabled) return;                                                                   // exempt, and deliberately dimmer
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return;
      const b = el.getBoundingClientRect();
      if (b.width < 2 || b.height < 2) return;
      const bw = parseFloat(cs.borderTopWidth) || 0, bs = cs.borderTopStyle;
      if (bw < 1 || bs === 'none') { bad.push({ id: el.id || el.tagName.toLowerCase(), why: 'no border at all', w: bw, s: bs }); return; }
      const behind = stack(el);
      const fill = over(parse(cs.backgroundColor) || { r: 0, g: 0, b: 0, a: 0 }, behind);
      const stroke = over(parse(cs.borderTopColor), behind);
      const vsFill = ratio(stroke, fill), vsBehind = ratio(stroke, behind);
      seen.push({ id: el.id || el.tagName.toLowerCase(), stroke: rgb(stroke), vsFill, vsBehind, token: cs.borderTopColor.replace(/\s+/g, '') });
      if (vsFill < 3 || vsBehind < 3) bad.push({ id: el.id || el.tagName.toLowerCase(), stroke: rgb(stroke), vsFill, vsBehind, fill: rgb(fill), behind: rgb(behind) });
    });
    return { token, count: seen.length, bad, sample: seen.slice(0, 3) };
  });

  await p.setViewportSize({ width: 390, height: 900 });
  await p.goto(origin + '/?cb=fl1', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.evaluate((s) => { localStorage.setItem('vp-library.v1', JSON.stringify(s)); localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1 })); localStorage.removeItem('vp-resume.v1'); }, lib);

  const out = {};
  for (const theme of ['light', 'dark']) {
    await p.evaluate((t) => { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', theme: t })); }, theme);
    await p.goto(origin + '/?cb=fl-' + theme, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(400);
    for (const w of [390, 320]) {
      await p.setViewportSize({ width: w, height: 900 });
      await p.waitForTimeout(400);
      const r = await sweep();
      out[theme + '@' + w] = r;
      // the sweep has to have something to measure, or a green run means nothing
      assert.ok(r.count >= 40, 'the sweep found the fields (' + r.count + ' at ' + theme + '/' + w + ')');
      assert.equal(r.bad.length, 0, 'every field boundary clears 3:1 in ' + theme + ' at ' + w + ': ' + JSON.stringify(r.bad.slice(0, 6)));
      assert.ok(/^#?[0-9a-f]{3,8}$/i.test(r.token) || /rgb/.test(r.token), 'the token resolves to a colour: ' + JSON.stringify(r.token));
    }
    // the guard is not satisfied by any old border: the fields wear the token itself
    const hex = out[theme + '@390'].token.replace('#', '');
    const want = hex.length === 6
      ? 'rgb(' + parseInt(hex.slice(0, 2), 16) + ',' + parseInt(hex.slice(2, 4), 16) + ',' + parseInt(hex.slice(4, 6), 16) + ')'
      : '';
    const wore = out[theme + '@390'].sample.filter((s) => s.token === want);
    assert.ok(wore.length > 0, 'the fields wear the --field-line token (' + want + ') in ' + theme + ': ' + JSON.stringify(out[theme + '@390'].sample));
  }
  const worst = Math.min(...Object.values(out).flatMap((r) => r.sample.map((s) => Math.min(s.vsFill, s.vsBehind))));
  console.log('ok - every field boundary clears 3:1 in both themes at 390 and 320: ' +
    JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, { fields: v.count, worst: Math.min(...v.sample.map((s) => Math.min(s.vsFill, s.vsBehind))) }]))) + ' token ' + out['light@390'].token);
});
