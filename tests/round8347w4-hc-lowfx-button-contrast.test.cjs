// Round 8347 (worker 4): with high contrast on AND reduced effects on, every .btn painted flat var(--teal) #3a8a77
// and its white label measured 4.13:1 - under AA's 4.5 for normal text, in the one theme whose whole job is contrast.
//
// Which rule won, read from CSS.getMatchedStylesForNode and confirmed by painting: html.high-contrast .btn declares
// background:#1d5a4b !important then background:color-mix(in srgb, var(--teal) 58%, #000) !important, and
// html.low-fx .btn declares background:var(--teal) !important. Equal specificity (0,2,0), both !important, so source
// order decides - and the low-fx rule sits at byte 137895 against the high-contrast rule's 82745, so reduced effects
// silently undid the darkening. High contrast alone paints #215045 and measures 9:1; reduced effects alone is a plain
// teal button, which is the intended light-theme look. Only the combination was wrong, which is why neither theme's
// own probe found it.
//
// Measured: musicModeBtn 296x48, dlInfoBtn 102x52, loadBtn 322x48, all painted 58,138,119 with white labels = 4.13:1.
const assert = require('node:assert');

const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const ratio = (a, b) => { const la = lum(a), lb = lum(b); return Math.round(((Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)) * 100) / 100; };

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const fx = require('./vp-fixtures.cjs');
  const { decodePNG } = require('./w4-measure.cjs');

  // Painted background inside the button, with the label's glyphs taken out of the picture, then white against it.
  const measure = async (id) => {
    await p.evaluate((i) => document.getElementById(i).scrollIntoView({ block: 'center', behavior: 'instant' }), id);
    await p.waitForTimeout(280);
    const b = await p.evaluate((i) => { const e = document.getElementById(i); const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
      return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), color: cs.color, vh: innerHeight }; }, id);
    assert.ok(b.y > 2 && b.y + b.h < b.vh - 2, id + ': not fully in view to measure');
    const tag = await p.addStyleTag({ content: '*{color:transparent!important;-webkit-text-fill-color:transparent!important}' });
    await p.waitForTimeout(140);
    const img = decodePNG(await p.screenshot({ animations: 'disabled' }));
    await tag.evaluate((el) => el.remove());
    const counts = {}; let mode = null, mn = 0;
    for (let y = b.y + 2; y < b.y + b.h - 2; y += 1) for (let x = b.x + 2; x < b.x + b.w - 2; x += 1) { const v = img.px(x, y); const k = v.join(','); counts[k] = (counts[k] || 0) + 1; if (counts[k] > mn) { mn = counts[k]; mode = v; } }
    assert.ok(mode, id + ': no painted pixels inside the box');
    return { id, color: b.color, bg: mode, r: ratio([255, 255, 255], mode) };
  };

  const load = async (cb, lowFx) => {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, theme: 'light', highContrast: true })); });
    await p.goto(origin + '?cb=' + cb, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(500);
    await p.evaluate((fx) => { document.documentElement.classList.add('high-contrast'); if (fx) document.documentElement.classList.add('low-fx');
      document.documentElement.style.scrollBehavior = 'auto'; }, lowFx);
    await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
    await p.waitForTimeout(1300);
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(400);
  };

  const rows = [];
  await load('r8347hc', true);
  for (const id of ['musicModeBtn', 'dlInfoBtn', 'loadBtn']) rows.push({ state: 'hc+lowfx', ...(await measure(id)) });
  await load('r8347hconly', false);
  for (const id of ['musicModeBtn', 'dlInfoBtn', 'loadBtn']) rows.push({ state: 'hc', ...(await measure(id)) });

  for (const r of rows) console.log('  ' + (r.r < 4.5 ? 'FAIL' : 'ok  ') + ' ' + r.state + ' ' + r.id + ' ' + r.color + ' on ' + r.bg.join(',') + ' = ' + r.r.toFixed(2) + ':1');
  const bad = rows.filter((r) => r.r < 4.5).map((r) => r.state + ' ' + r.id + ' ' + r.r.toFixed(2) + ':1');
  assert.deepStrictEqual(bad, [], 'a .btn label must stay at or above 4.5:1 in high contrast, with or without reduced effects');
  console.log('PASS round 8347: high-contrast button labels >= 4.5:1 with and without reduced effects - ' + rows.map((r) => r.state + ' ' + r.r.toFixed(2)).join(', '));
  process.exit(0);
}).catch((e) => { console.error(e && e.message); process.exit(1); });
