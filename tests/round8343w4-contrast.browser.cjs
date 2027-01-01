// Round 8343 (worker 4): WCAG AA contrast for the two failures the probe found, asserted at their measured ratios so a
// later theme change that brings them back goes red by name.
//
// Method, the same one the probe used and validated with two known controls (2.85 must fail, 4.54 must pass): the text
// colour is the computed `color` composited over the measured background when it carries alpha, and the background is
// the modal painted colour inside the element's box, sampled from a screenshot taken with every glyph transparent. The
// element is scrolled into view first - an element measured while a fixed overlay covers it reads the overlay's pixels
// as its background, which is what produced three false failures in the probe report.
//
// Before: #lpMiniBack447 and #lpMiniClose447 in the light theme were 1.00:1 (white text on an opaque white chip), and
// #loadBtn was 4.13:1 (white on the brand teal rgb(58,138,119)). Both are normal text, so both need 4.5:1.
const assert = require('node:assert');

const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const ratio = (a, b) => { const la = lum(a), lb = lum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); };
const parseC = (s) => { const sm = /color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)/.exec(s);
  if (sm) return [Math.round(+sm[1] * 255), Math.round(+sm[2] * 255), Math.round(+sm[3] * 255), sm[4] === undefined ? 1 : +sm[4]];
  const m = /rgba?\(([^)]+)\)/.exec(s); if (m) { const q = m[1].split(',').map(parseFloat); return [q[0], q[1], q[2], q.length > 3 ? q[3] : 1]; }
  return null; };

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const fx = require('./vp-fixtures.cjs');
  const { decodePNG } = require('./w4-measure.cjs');

  const measure = async (sel, setup, wait = 700) => {
    if (setup) await p.evaluate(setup);
    await p.waitForTimeout(wait);
    const ok = await p.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; e.scrollIntoView({ block: 'center' }); return true; }, sel);
    if (!ok) return { sel, missing: true };
    await p.waitForTimeout(400);
    const info = await p.evaluate((s) => { const e = document.querySelector(s); const cs = getComputedStyle(e); const r = e.getBoundingClientRect();
      return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), color: cs.color, fs: cs.fontSize, fw: cs.fontWeight }; }, sel);
    await p.addStyleTag({ content: '*{color:transparent!important;-webkit-text-fill-color:transparent!important}' });
    await p.waitForTimeout(200);
    const plate = decodePNG(await p.screenshot());
    await p.evaluate(() => { document.querySelectorAll('style').forEach((s) => { if (s.textContent.includes('text-fill-color:transparent!important')) s.remove(); }); });
    const counts = {}; let mode = null, modeN = 0, n = 0;
    for (let y = Math.max(0, info.y + 1); y < Math.min(plate.h - 1, info.y + info.h); y += 2)
      for (let x = Math.max(0, info.x + 1); x < Math.min(plate.w - 1, info.x + info.w); x += 2) { const px = plate.px(x, y); n++; const k = px.join(','); counts[k] = (counts[k] || 0) + 1; if (counts[k] > modeN) { modeN = counts[k]; mode = px; } }
    const c = parseC(info.color);
    if (!c || !n) return { sel, unresolved: true };
    const fg = [Math.round(c[0] * c[3] + mode[0] * (1 - c[3])), Math.round(c[1] * c[3] + mode[1] * (1 - c[3])), Math.round(c[2] * c[3] + mode[2] * (1 - c[3]))];
    const large = parseFloat(info.fs) >= 24 || (parseFloat(info.fs) >= 18.66 && Number(info.fw) >= 700);
    return { sel, fs: info.fs, fw: info.fw, large, need: large ? 3 : 4.5, ratio: Math.round(ratio(fg, mode) * 100) / 100, bg: mode, color: info.color, share: Math.round(modeN / n * 100) / 100 };
  };

  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, theme: 'light' })); });
  await p.goto(origin + '?cb=r8343', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);
  await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
  await p.waitForTimeout(1500);
  await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.documentElement.classList.add('low-fx'); document.querySelectorAll('details').forEach((d) => { d.open = true; }); document.querySelectorAll('.sec-collapsed').forEach((s) => s.classList.remove('sec-collapsed')); });

  // the mini player only exists while the player section is out of view
  // the mini player is created when the player section leaves the viewport, and it takes a moment to appear
  const mini = [];
  await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  for (let i = 0; i < 6; i++) {
    if (await p.evaluate(() => !!document.querySelector('.lpMini447'))) break;
    await p.waitForTimeout(400);
  }
  assert.ok(await p.evaluate(() => !!document.querySelector('.lpMini447')), 'the mini player never came up, so its two chips cannot be measured');
  for (const id of ['lpMiniBack447', 'lpMiniClose447']) {
    mini.push(await measure('#' + id, null, 200));
  }
  const load = await measure('#loadBtn', () => window.scrollTo(0, 0));

  const rows = [...mini, load];
  for (const r of rows) {
    assert.ok(!r.missing && !r.unresolved, r.sel + ' could not be measured: ' + JSON.stringify(r));
    assert.ok(r.share >= 0.6, r.sel + ' background is not one colour (' + r.share + ' coverage), so the ratio is not honest');
    assert.ok(r.ratio >= r.need, r.sel + ' contrast ' + r.ratio + ':1 at ' + r.fs + '/' + r.fw + ', needs ' + r.need + ':1');
  }
  console.log('PASS round8343: ' + rows.map((r) => r.sel + ' ' + r.ratio + ':1 (' + r.fs + '/' + r.fw + ')').join(', '));
  process.exit(0);
}).catch((e) => { console.error(e); process.exit(1); });
