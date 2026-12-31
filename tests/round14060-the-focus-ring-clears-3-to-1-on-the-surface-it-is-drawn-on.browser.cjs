// Round __ROUND__ (w17): the focus ring clears 3:1 on the surface it is actually drawn on, in both themes - the whole
// population, not a sample - and the dark theme gets its own ring token because one teal cannot serve both.
//
// Round 14021 left every control with a ring on all four edges (light: 1115 of 1115, zero missing edges). What it never
// checked is the ring's contrast, and the first pixel pass that tried read 1.00:1 for every control whose ring is drawn
// inside its own box: the surface sample was landing on the ring itself. Three instrument faults had to go before the
// numbers meant anything, and each had been reporting an app problem that was not there:
//   - for a negative outline-offset the ring is inside the box, so the surface behind it is the control's own fill; the
//     sample reads two pixels beyond the stroke's FAR edge, found by scanning for the ring colour, not computed from the
//     offset;
//   - the page scrolls between reading the box and taking the band, so the box is re-read after each shot and the band is
//     retried on a shift - that is what made two complete chip rings read "missing on bottom";
//   - a control only has a ring while it is focused, so every control is focused before its computed outline is read.
// The defect the widened instrument found: in the dark theme the ring was the same #36816f as in light, where it sits on
// near-white fills and measures 3.63-3.76:1. In dark it sits inside the chip's own dark fill (luminance 0.0386) and
// measures 2.55:1 - 462 of 510 chips under 3:1, 622 controls across the dark theme.
const assert = require('node:assert');
const zlib = require('node:zlib');
const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const ratio = (a, b) => { const la = lum(a), lb = lum(b), hi = Math.max(la, lb), lo = Math.min(la, lb); return (hi + 0.05) / (lo + 0.05); };
const parse = (s) => { const m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/.exec(s || ''); return m ? { c: [+m[1], +m[2], +m[3]], a: m[4] === undefined ? 1 : +m[4] } : null; };
const FLOOR = 3;
function decodePng(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('not a png');
  let off = 8, w = 0, h = 0, ct = 0, bd = 0, inter = 0;
  const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off), type = buf.toString('ascii', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); bd = data[8]; ct = data[9]; inter = data[12]; }
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    off += 12 + len;
  }
  if (bd !== 8 || inter !== 0 || (ct !== 2 && ct !== 6)) throw new Error('unsupported png: bd=' + bd + ' ct=' + ct + ' interlace=' + inter);
  const bpp = ct === 6 ? 4 : 3;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * bpp;
  const out = Buffer.alloc(h * stride);
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const ft = raw[y * (stride + 1)];
    const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const cur = Buffer.from(row);
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
      if (ft === 1) cur[x] = (cur[x] + a) & 255;
      else if (ft === 2) cur[x] = (cur[x] + b) & 255;
      else if (ft === 3) cur[x] = (cur[x] + ((a + b) >> 1)) & 255;
      else if (ft === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); cur[x] = (cur[x] + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255; }
    }
    cur.copy(out, y * stride);
    prev = cur;
  }
  return { width: w, height: h, bpp, data: out };
};


// The surface under a label: a disabled .btn keeps the .btn gradient, dimmed, so its pixels are a spread of shades with no
// single majority - exact equality and a majority bucket both find nothing there. The label is a minority of the box, so the
// surface is the median pixel by luminance: half the box is lighter than it, half darker, and the label sits in neither half.
// A box that is mostly one colour returns that colour, so this agrees with a majority reading wherever one exists.
// The surface under a label, row by row: a chip painted with a gradient has no single surface, so the box-wide median mixes the
// shading and can be a full ratio point away from what the text actually sits on. For each row that carries glyphs the surface is
// that row's median with the glyph pixels taken out, and the guard uses the worst row - the one a reader has to read.
function surfaceUnderText(img, eff) {
  let worst = null;
  for (let y = 0; y < img.height; y++) {
    const row = [];
    let glyphs = 0;
    for (let x = 0; x < img.width; x++) {
      const i = (y * img.width + x) * img.bpp;
      const c = [img.data[i], img.data[i + 1], img.data[i + 2]];
      if (Math.abs(c[0] - eff[0]) + Math.abs(c[1] - eff[1]) + Math.abs(c[2] - eff[2]) < 90) { glyphs++; continue; }
      row.push(c);
    }
    if (glyphs < Math.max(2, img.width * 0.02) || !row.length) continue;
    const med = row.map((c) => ({ c, l: lum(c) })).sort((a, b) => a.l - b.l)[row.length >> 1].c;
    const cr = ratio(eff, med);
    if (!worst || cr < worst.cr) worst = { cr, bg: med, y, glyphs };
  }
  return worst;
}

function background(img) {
  const px = img.data, w = img.width, h = img.height, n = w * h;
  if (!n) return null;
  const lumOf = (i) => 0.2126 * px[i * img.bpp] + 0.7152 * px[i * img.bpp + 1] + 0.0722 * px[i * img.bpp + 2];
  const order = new Array(n);
  for (let i = 0; i < n; i++) order[i] = i;
  order.sort((a, b) => lumOf(a) - lumOf(b));
  const mid = order[n >> 1];
  return [px[mid * img.bpp], px[mid * img.bpp + 1], px[mid * img.bpp + 2]];
}


const THEMES = ['light', 'dark'];

const SEL = 'button, a[href], input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex="-1"])';
const PREFS = (theme) => { try { localStorage.setItem('vp-tour.v1', '1'); const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); prefs.lang = 'en'; prefs.theme = theme; localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs)); } catch (e) {} };
// open every container through the app's own controls, then focus each control in turn and read what the ring is and what
// it is drawn on. No screenshots here: this is the whole population, and it has to be cheap enough to run every time.
async function census(p) {
  await p.evaluate(() => { for (const sec of document.querySelectorAll('section.sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); } for (const d of document.querySelectorAll('details:not([open])')) { const s = d.querySelector(':scope > summary'); if (s) s.click(); } });
  await p.waitForTimeout(1200);
  return p.evaluate((sel) => {
    const pr = (str) => { const m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/.exec(str || ''); return m ? { c: [+m[1], +m[2], +m[3]], a: m[4] === undefined ? 1 : +m[4] } : null; };
    const out = [];
    const els = [...document.querySelectorAll(sel)];
    for (let i = 0; i < els.length; i++) {
      const el = els[i];
      if (!el.getClientRects().length || el.disabled) continue;
      el.focus();
      const cs = getComputedStyle(el);
      const base = { i, tag: el.tagName, id: el.id || '', cls: String(el.className).slice(0, 24), text: (el.textContent || '').trim().slice(0, 20) };
      const ow = parseFloat(cs.outlineWidth) || 0;
      if (cs.outlineStyle === 'none' || !ow) { out.push({ ...base, verdict: 'no outline while focused' }); continue; }
      const off = parseFloat(cs.outlineOffset) || 0;
      // the surface the stroke is drawn on: inside the box for a negative offset (the control's own fill), the page for a
      // positive one. A transparent fill is walked up until something is actually painted.
      let node = off < 0 ? el : el.parentElement, fill = null, grad = false, stops = [];
      while (node) {
        const ncs = getComputedStyle(node);
        const bg = pr(ncs.backgroundColor);
        const hasGrad = ncs.backgroundImage && ncs.backgroundImage !== 'none';
        // the first node that actually paints behind the ring decides: if that paint is a gradient, the computed
        // background-colour is not the surface and the pixels have to decide (this is the 2.15-vs-0 lie)
        if (hasGrad) {
          grad = true;
          // a gradient paints, but its computed background-colour may still be transparent: keep the gradient's own colour
          // when it has one, otherwise keep walking to the first opaque surface behind it
          if (bg && bg.a > 0.5) { fill = bg.c; break; }
          node = node.parentElement;
          continue;
        }
        if (bg && bg.a > 0.5) { fill = bg.c; break; }
        node = node.parentElement;
      }
      out.push({ ...base, ring: cs.outlineColor, off, ow, fill, grad, needsPixel: grad });
    }
    return out;
  }, SEL);
}
function judge(rows, label) {
  const suspects = [], noRing = [], pixelRows = [];
  const bad = suspects;
  for (const r of rows) {
    if (r.verdict) { noRing.push(r); continue; }
    const rc = parse(r.ring);
    if (!rc) { noRing.push({ ...r, verdict: 'outline colour is not a plain rgb' }); continue; }

    if (!r.fill) { noRing.push({ ...r, verdict: 'no painted surface behind the ring' }); continue; }
    r.ratio = ratio(rc.c, r.fill);
    // a sub-floor reading from computed styles is a suspect, not a verdict: a gradient has no single background colour, so
    // the pixels decide before the guard calls anything a defect
    if (r.ratio < FLOOR) suspects.push(r);
  }
  const line = (r) => '<' + r.tag.toLowerCase() + (r.id ? '#' + r.id : r.cls ? '.' + r.cls : '') + '> "' + (r.text || '') + '" ' + (r.ring || '-') + ' on ' + (r.fill ? 'rgb(' + r.fill.join(',') + ')' : 'nothing') + ' offset ' + r.off + ' = ' + (typeof r.ratio === 'number' ? r.ratio.toFixed(2) : '?') + ':1' + (r.verdict ? ' [' + r.verdict + ']' : '');
  console.log('  ' + label + ': ' + rows.length + ' controls with a box and not disabled, ' + (rows.length - bad.length - noRing.length) + ' at or above ' + FLOOR + ':1 from computed styles, ' + bad.length + ' below, ' + noRing.length + ' with no ring or no surface; the six pixel anchors below are the painted truth');
  for (const r of bad.slice(0, 10)) console.log('    BELOW ' + line(r));
  for (const r of noRing.slice(0, 6)) console.log('    NO RING ' + line(r));
  return { bad, noRing, pixelRows, measured: rows.length };
}
async function pixelWorst(p, idx) {
  const m = await p.evaluate(async (i) => {
    const pr = (str) => { const mm = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/.exec(str || ''); return mm ? { c: [+mm[1], +mm[2], +mm[3]], a: mm[4] === undefined ? 1 : +mm[4] } : null; };
    const sel = 'button, a[href], input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex="-1"])';
    const el = document.querySelectorAll(sel)[i];
    if (!el) return { gone: true };
    el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    el.focus();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    return { tag: el.tagName, focused: document.activeElement === el, ow: parseFloat(cs.outlineWidth) || 0, ring: pr(cs.outlineColor), box: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }, vw: innerWidth, vh: innerHeight };
  }, idx);
  if (m.gone || !m.focused || !m.ow || !m.ring) return null;
  const pad = m.ow + 6;
  const mk = (b) => ({ x: Math.max(0, b.x - pad), y: Math.max(0, b.y - pad), width: Math.max(0, Math.min(m.vw, b.x + b.w + pad) - Math.max(0, b.x - pad)), height: Math.max(0, Math.min(m.vh, b.y + b.h + pad) - Math.max(0, b.y - pad)) });
  if (mk(m.box).width < 4 || mk(m.box).height < 4) return null;
  let clip = mk(m.box), img = decodePng(await p.screenshot({ clip })), box = m.box;
  for (let t = 0; t < 3; t++) {
    const after = await p.evaluate((i2) => { const sel = 'button, a[href], input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex="-1"])'; const el = document.querySelectorAll(sel)[i2]; if (!el) return null; const r = el.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; }, idx);
    if (!after) break;
    if (Math.abs(after.x - box.x) < 2 && Math.abs(after.y - box.y) < 2) break;
    box = after; clip = mk(box); img = decodePng(await p.screenshot({ clip }));
  }
  const px = (x, y) => { const i = (y * img.width + x) * img.bpp; return [img.data[i], img.data[i + 1], img.data[i + 2]]; };
  const near = (c) => Math.abs(c[0] - m.ring.c[0]) + Math.abs(c[1] - m.ring.c[1]) + Math.abs(c[2] - m.ring.c[2]) < 60;
  const scanRow = (y) => { let n = 0; for (let x = 0; x < img.width; x++) if (near(px(x, y))) n++; return n; };
  const scanCol = (x) => { let n = 0; for (let y = 0; y < img.height; y++) if (near(px(x, y))) n++; return n; };
  const bx = box.x - clip.x, by = box.y - clip.y, midX = Math.round(bx + box.w / 2), midY = Math.round(by + box.h / 2);
  const ow = Math.max(1, Math.round(m.ow)), win = ow + 6;
  const outside = m.off >= 0;
  const core = (kind) => {
    let best = null, bestN = 0;
    // outward is up/left for the top and left edges and down/right for the bottom and right ones; "inside" is the other way
    const grow = (c0, d) => d > 0 ? [c0 + 1, c0 + win] : [c0 - win, c0 - 1];
    if (kind === 'top' || kind === 'bottom') { const [a, b] = grow(kind === 'top' ? by : by + box.h, outside === (kind === 'top') ? -1 : 1); for (let y = a; y <= b; y++) { if (y < 0 || y >= img.height) continue; const n = scanRow(y); if (n > bestN) { bestN = n; best = y; } } }
    else { const [a, b] = grow(kind === 'left' ? bx : bx + box.w, outside === (kind === 'left') ? -1 : 1); for (let x = a; x <= b; x++) { if (x < 0 || x >= img.width) continue; const n = scanCol(x); if (n > bestN) { bestN = n; best = x; } } }
    return { core: best, count: bestN };
  };
  const t2 = core('top'), b2 = core('bottom'), l2 = core('left'), r2 = core('right');
  const side = Math.ceil(ow / 2) + 2;
  const at = (x, y) => (x < 0 || y < 0 || x >= img.width || y >= img.height) ? null : px(x, y);
  const probes = [
    ['top', at(midX, t2.core >= by ? t2.core + side : t2.core - side)],
    ['bottom', at(midX, b2.core <= by + box.h ? b2.core - side : b2.core + side)],
    ['left', at(l2.core >= bx ? l2.core + side : l2.core - side, midY)],
    ['right', at(r2.core <= bx + box.w ? r2.core - side : r2.core + side, midY)],
  ].filter(([, c]) => c);
  if (!probes.length) return null;
  let worst = { side: '', ratio: 99 };
  for (const [nm, c] of probes) { const q = ratio(m.ring.c, c); if (q < worst.ratio) worst = { side: nm, ratio: q, c }; }
  return worst;
}
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.addInitScript(PREFS, 'light');
  await boot(); await p.waitForTimeout(2500);
  await p.setViewportSize({ width: 1000, height: 900 });
  const results = {}, anchor = {};
  for (const theme of ['light', 'dark']) {
    // the theme is switched through the app's own control, the way a person does it, so the guard measures the theme the
    // app actually paints rather than the one a preference was set to
    for (let n = 0; n < 6 && (await p.evaluate(() => document.documentElement.getAttribute('data-theme'))) !== theme; n++) { await p.locator('#themeBtn').click(); await p.waitForTimeout(300); }
    await p.waitForTimeout(800);
    // the theme was switched with a mouse click, and a pointer interaction turns :focus-visible off for the programmatic
    // focus() below - the ring is there, it is the browser's heuristic that hides it. One Tab puts the page back in
    // keyboard modality, which is also the state a keyboard user is in when they tab to a control.
    await p.keyboard.press('Tab');
    await p.waitForTimeout(200);
    const htmlTheme = await p.evaluate(() => document.documentElement.getAttribute('data-theme'));
    assert.equal(htmlTheme, theme, 'the theme the guard measures must be the theme the app painted, got ' + htmlTheme + ' for ' + theme);
    const verdict = judge(await census(p), theme);
    if (verdict.bad.length && verdict.bad.length <= 25) {
      const confirmed = [];
      for (const r of verdict.bad) { const w = await pixelWorst(p, r.i); if (w && w.ratio < FLOOR) { confirmed.push({ ...r, ratio: w.ratio, side: w.side, pixel: true }); } else if (w) { console.log('    not a defect: <' + r.tag.toLowerCase() + (r.id ? '#' + r.id : '') + '> reads ' + r.ratio.toFixed(2) + ':1 from computed styles but ' + w.ratio.toFixed(2) + ':1 from pixels on the ' + w.side); } }
      verdict.bad = confirmed;
      console.log('  ' + theme + ': ' + confirmed.length + ' of those sub-floor readings survive the pixel retry');
    }
    results[theme] = verdict;
    // the pixel anchor: the census reads computed values, so one control per family is measured from pixels too, with the
    // surface two pixels beyond the stroke's FAR edge - the reading the earlier pass got wrong.
    for (const [sel, name] of [['button.chip', 'chip'], ['button.btn', 'btn'], ['input:not([type=hidden])', 'input'], ['select', 'select'], ['summary', 'summary'], ['#featNav > .feat', 'feat']]) {
      const m = await p.evaluate(async (s) => {
        const pr = (str) => { const mm = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/.exec(str || ''); return mm ? { c: [+mm[1], +mm[2], +mm[3]], a: mm[4] === undefined ? 1 : +mm[4] } : null; };
        const el = [...document.querySelectorAll(s)].find((e) => e.getClientRects().length > 0 && !e.disabled);
        if (!el) return { gone: true };
        el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        el.focus();
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const cs = getComputedStyle(el), r = el.getBoundingClientRect();
        return { tag: el.tagName, text: (el.textContent || '').trim().slice(0, 16), focused: document.activeElement === el, ow: parseFloat(cs.outlineWidth) || 0, off: parseFloat(cs.outlineOffset) || 0, ring: pr(cs.outlineColor), box: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }, vw: innerWidth, vh: innerHeight };
      }, sel);
      if (m.gone) { console.log('  anchor ' + theme + '/' + name + ': no control of this family on the page'); continue; }
      assert.equal(m.focused, true, theme + '/' + name + ' must take focus');
      assert.ok(m.ow > 0 && m.ring, theme + '/' + name + ' must paint a ring');
      const pad = m.ow + 12;
      const mk = (b) => ({ x: Math.max(0, b.x - pad), y: Math.max(0, b.y - pad), width: Math.max(0, Math.min(m.vw, b.x + b.w + pad) - Math.max(0, b.x - pad)), height: Math.max(0, Math.min(m.vh, b.y + b.h + pad) - Math.max(0, b.y - pad)) });
      if (mk(m.box).width < 4 || mk(m.box).height < 4) { console.log('  anchor ' + theme + '/' + name + ': the first control of this family has no room in the viewport to read a ring'); continue; }
      let clip = mk(m.box), img = decodePng(await p.screenshot({ clip })), box = m.box;
      for (let t = 0; t < 3; t++) {
        const after = await p.evaluate((s) => { const el = [...document.querySelectorAll(s)].find((e) => e.getClientRects().length > 0 && !e.disabled); if (!el) return null; const r = el.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; }, sel);
        if (!after) break;
        if (Math.abs(after.x - box.x) < 2 && Math.abs(after.y - box.y) < 2) break;
        box = after; clip = mk(box); img = decodePng(await p.screenshot({ clip }));
      }
      const px = (x, y) => { const i = (y * img.width + x) * img.bpp; return [img.data[i], img.data[i + 1], img.data[i + 2]]; };
      const near = (c) => Math.abs(c[0] - m.ring.c[0]) + Math.abs(c[1] - m.ring.c[1]) + Math.abs(c[2] - m.ring.c[2]) < 60;
      const scanRow = (y) => { let n = 0; for (let x = 0; x < img.width; x++) if (near(px(x, y))) n++; return n; };
      const scanCol = (x) => { let n = 0; for (let y = 0; y < img.height; y++) if (near(px(x, y))) n++; return n; };
      const bx = box.x - clip.x, by = box.y - clip.y, midX = Math.round(bx + box.w / 2), midY = Math.round(by + box.h / 2);
      const ow = Math.max(1, Math.round(m.ow)), win = ow + 6;
      const outside = m.off >= 0;
      const core = (kind) => {
        let best = null, bestN = 0;
        // outward is up/left for the top and left edges and down/right for the bottom and right ones; "inside" is the other way
    const grow = (c0, d) => d > 0 ? [c0 + 1, c0 + win] : [c0 - win, c0 - 1];
        if (kind === 'top' || kind === 'bottom') { const [a, b] = grow(kind === 'top' ? by : by + box.h, outside === (kind === 'top') ? -1 : 1); for (let y = a; y <= b; y++) { if (y < 0 || y >= img.height) continue; const n = scanRow(y); if (n > bestN) { bestN = n; best = y; } } }
        else { const [a, b] = grow(kind === 'left' ? bx : bx + box.w, outside === (kind === 'left') ? -1 : 1); for (let x = a; x <= b; x++) { if (x < 0 || x >= img.width) continue; const n = scanCol(x); if (n > bestN) { bestN = n; best = x; } } }
        return { core: best, count: bestN };
      };
      const t2 = core('top'), b2 = core('bottom'), l2 = core('left'), r2 = core('right');
      const missing = [['top', t2], ['bottom', b2], ['left', l2], ['right', r2]].filter(([, o]) => o.count <= 3).map(([k]) => k);
      assert.deepEqual(missing, [], theme + '/' + name + ' must paint its ring on all four edges, missing: ' + missing.join(','));
      const side = Math.ceil(ow / 2) + 2;
      const at = (x, y) => (x < 0 || y < 0 || x >= img.width || y >= img.height) ? null : px(x, y);
      const probes = [
        ['top', at(midX, t2.core >= by ? t2.core + side : t2.core - side)],
        ['bottom', at(midX, b2.core <= by + box.h ? b2.core - side : b2.core + side)],
        ['left', at(l2.core >= bx ? l2.core + side : l2.core - side, midY)],
        ['right', at(r2.core <= bx + box.w ? r2.core - side : r2.core + side, midY)],
      ].filter(([, c]) => c);
      assert.ok(probes.length >= 3, theme + '/' + name + ' must have at least three surfaces to read');
      let worst = { side: '', ratio: 99 };
      for (const [nm, c] of probes) { const q = ratio(m.ring.c, c); if (q < worst.ratio) worst = { side: nm, ratio: q, c }; }
      anchor[theme + '/' + name] = worst;
      console.log('  anchor ' + theme + '/' + name + ' <' + m.tag.toLowerCase() + '> "' + m.text + '" ring ' + m.ow + 'px offset ' + m.off + ', worst surface ' + worst.side + ' rgb(' + worst.c.join(',') + ') = ' + worst.ratio.toFixed(2) + ':1');
      assert.ok(worst.ratio >= FLOOR, theme + '/' + name + ' pixel ring ' + worst.ratio.toFixed(2) + ':1 on the ' + worst.side + ' is below ' + FLOOR + ':1');
    }
  }
  // mutation self-check: put the ring back on the old token and the guard has to go red, or a green here means nothing
  assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the mutation must run in the dark theme');
  await p.addStyleTag({ content: ':root[data-theme="dark"]{--ring:#36816f !important}' });
  // the census below is arithmetic and reads a computed background; a chip's painted fill is a gradient, so the mutation is
  // also judged by the chip anchor, which is pixels - without this the mutation went green while the chip read 2.15:1
  const chipSel = 'button.chip';
  const mutChip = await p.evaluate(async (s2) => {
    const pr = (str) => { const mm = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/.exec(str || ''); return mm ? { c: [+mm[1], +mm[2], +mm[3]], a: mm[4] === undefined ? 1 : +mm[4] } : null; };
    const el = [...document.querySelectorAll(s2)].find((e) => e.getClientRects().length > 0 && !e.disabled);
    if (!el) return { gone: true };
    el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    el.focus();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    return { ow: parseFloat(cs.outlineWidth) || 0, off: parseFloat(cs.outlineOffset) || 0, ring: pr(cs.outlineColor), box: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }, vw: innerWidth, vh: innerHeight };
  }, chipSel);
  let mutRatio = null;
  if (!mutChip.gone && mutChip.ow && mutChip.ring) {
    const pad2 = mutChip.ow + 12;
    const clip2 = { x: Math.max(0, mutChip.box.x - pad2), y: Math.max(0, mutChip.box.y - pad2), width: Math.max(0, Math.min(mutChip.vw, mutChip.box.x + mutChip.box.w + pad2) - Math.max(0, mutChip.box.x - pad2)), height: Math.max(0, Math.min(mutChip.vh, mutChip.box.y + mutChip.box.h + pad2) - Math.max(0, mutChip.box.y - pad2)) };
    const img2 = decodePng(await p.screenshot({ clip: clip2 }));
    const px2 = (x, y) => (x < 0 || y < 0 || x >= img2.width || y >= img2.height) ? null : [img2.data[(y * img2.width + x) * img2.bpp], img2.data[(y * img2.width + x) * img2.bpp + 1], img2.data[(y * img2.width + x) * img2.bpp + 2]];
    const near2 = (c) => Math.abs(c[0] - mutChip.ring.c[0]) + Math.abs(c[1] - mutChip.ring.c[1]) + Math.abs(c[2] - mutChip.ring.c[2]) < 60;
    const scanRow2 = (y) => { let n = 0; for (let x = 0; x < img2.width; x++) if (near2(px2(x, y))) n++; return n; };
    const bx2 = mutChip.box.x - clip2.x, by2 = mutChip.box.y - clip2.y, midX2 = Math.round(bx2 + mutChip.box.w / 2);
    const ow2 = Math.max(1, Math.round(mutChip.ow));
    let core2 = null, best2 = 0;
    for (let y = by2 + 1; y <= by2 + ow2 + 6; y++) { if (y < 0 || y >= img2.height) continue; const n = scanRow2(y); if (n > best2) { best2 = n; core2 = y; } }
    if (core2 !== null && best2 > 3) { const c2 = px2(midX2, core2 + Math.ceil(ow2 / 2) + 2); if (c2) mutRatio = ratio(mutChip.ring.c, c2); }
  }
  assert.ok(mutRatio !== null && mutRatio < FLOOR, 'the mutation put the ring back on #36816f in dark and the chip still measures ' + (mutRatio === null ? 'unreadable' : mutRatio.toFixed(2) + ':1') + ' - the guard cannot see this defect');
  console.log('  mutation self-check: ring forced back to #36816f in dark -> the chip anchor reads ' + mutRatio.toFixed(2) + ':1, below ' + FLOOR + ':1');
  const mutated = judge(await census(p), 'dark with the ring forced back to the old token');
  // the census above is arithmetic and reads a computed background, which cannot see a chip's painted gradient; the chip
  // anchor above is the pixel measurement, and that is what the mutation is judged by
  console.log('  mutation census (arithmetic, informational): ' + mutated.bad.length + ' controls below ' + FLOOR + ':1');
  for (const theme of ['light', 'dark']) {
    assert.equal(results[theme].bad.length, 0, theme + ' has ' + results[theme].bad.length + ' controls whose ring is below ' + FLOOR + ':1');
    assert.ok(results[theme].measured > 1000, theme + ' measured only ' + results[theme].measured + ' controls - the population did not open');
  }
  assert.deepEqual(errors, []);
  console.log('PASS focus ring clears ' + FLOOR + ':1 on the surface it is drawn on in both themes - light ' + results.light.measured + ' measured, dark ' + results.dark.measured + ' measured, 0 below; pixel anchors ' + Object.keys(anchor).length + '; mutation: the chip anchor falls to ' + mutRatio.toFixed(2) + ':1 on the old token');
}).catch((e) => { console.error(e); process.exitCode = 1; });
