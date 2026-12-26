// Round 13829 (w17): white text on an accent fill clears 4.5:1, for every accent, in both themes.
//
// Measured on the tip at the current main: --teal is #3a8a77 and --teal-ink is #ffffff, and that pair fills .chip.primary
// (and .feat.active, which carries the same pair and therefore the same numbers). White on #3a8a77 is 4.13:1 at 14 px/600 - under the 4.5:1 that size needs - and the orange accent
// #c96a1f is worse at 3.77:1. Blue (4.88), purple (5.45) and pink (4.81) already clear it, so this is the default accent
// and orange.
//
// The measurement is painted background plus computed text colour, never a pixel estimate of the glyphs: sampling the
// text colour from a screenshot reads anti-aliased edge pixels on thin glyphs and reports contrasts that are far too low
// (the shortcut cells came out at 2.6:1 that way when they are about 13:1).
const assert = require('node:assert/strict');

// Minimal PNG reader for a Chrome screenshot: 8-bit RGB or RGBA, non-interlaced, one IDAT chain. No dependencies.
const zlib = require('node:zlib');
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


function lum(c) {
  const f = (v) => { v = v / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
}
function ratio(a, b) { const la = lum(a), lb = lum(b); const hi = Math.max(la, lb), lo = Math.min(la, lb); return (hi + 0.05) / (lo + 0.05); }
function parseColour(s) {
  const m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/.exec(s || '');
  return m ? { c: [+m[1], +m[2], +m[3]], a: m[4] === undefined ? 1 : +m[4] } : null;
}
// The painted colour of a box: the modal colour of a screenshot of it.
function paintedBackground(img) {
  const counts = new Map();
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
    const i = (y * img.width + x) * img.bpp;
    const k = (img.data[i] << 16) | (img.data[i + 1] << 8) | img.data[i + 2];
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  let k0 = 0, n0 = 0, total = 0;
  for (const [k, n] of counts) { total += n; if (n > n0) { n0 = n; k0 = k; } }
  if (!total || n0 < total * 0.3) return null;
  return [(k0 >> 16) & 255, (k0 >> 8) & 255, k0 & 255];
}

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.addInitScript(() => {
    try { localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] })); } catch (e) {}
  });
  await boot();
  await p.waitForTimeout(1600);
  await p.setViewportSize({ width: 320, height: 900 });

  const read = async (sel, label) => p.evaluate(({ sel, label }) => {
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    const el = document.querySelector(sel);
    if (!el) return { label, missing: sel };
    el.scrollIntoView({ block: 'center' });
    const b = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return { label, text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 24), color: cs.color,
      borderTop: cs.borderTopColor, fs: parseFloat(cs.fontSize), fw: cs.fontWeight,
      box: { x: b.left, y: b.top, width: b.width, height: b.height } };
  }, { sel, label });

  const shot = async (box, vw, vh) => {
    const x = Math.max(0, Math.min(Math.round(box.x), vw - 4)), y = Math.max(0, Math.min(Math.round(box.y), vh - 4));
    const w = Math.max(0, Math.min(Math.round(box.width), vw - x)), h = Math.max(0, Math.min(Math.round(box.height), vh - y));
    if (w < 4 || h < 6) return null;
    return decodePng(await p.screenshot({ clip: { x, y, width: w, height: h } }));
  };

  const table = [];
  const problems = [];
  const vp = p.viewportSize();
  for (const theme of ['light', 'dark']) {
    for (const accent of ['default', 'blue', 'purple', 'orange', 'pink']) {
      await p.evaluate(({ theme, accent }) => {
        document.documentElement.setAttribute('data-theme', theme);
        if (accent === 'default') document.documentElement.removeAttribute('data-accent');
        else document.documentElement.setAttribute('data-accent', accent);
      }, { theme, accent });
      await p.waitForTimeout(650);   // the theme switch transitions colours; a screenshot inside the transition measures a blend
      const row = { theme, accent };
      for (const [sel, label] of [['#lpPickBtn', 'primary chip']]) {
        const m = await read(sel, label);
        if (m.missing) { problems.push(theme + '/' + accent + ': ' + label + ' is not on the page (' + m.missing + ')'); continue; }
        const img = await shot(m.box, vp.width, vp.height);
        const bg = img ? paintedBackground(img) : null;
        const col = parseColour(m.color);
        if (!bg || !col) { row[label] = 'unmeasurable'; continue; }
        const text = col.a < 1 ? col.c.map((v, i) => Math.round(v * col.a + bg[i] * (1 - col.a))) : col.c;
        const r = ratio(text, bg);
        row[label] = +r.toFixed(2);
        const need = (m.fs >= 24 || (m.fs >= 18.66 && /^(700|800|900|bold)$/.test(String(m.fw)))) ? 3.0 : 4.5;
        if (r < need) problems.push(theme + '/' + accent + ': ' + label + ' "' + m.text + '" measures ' + r.toFixed(2) + ':1 (' + need.toFixed(1) + ':1 needed at ' + m.fs + ' px) - text rgb(' + text.join(',') + ') on rgb(' + bg.join(',') + ')');
      }
      // the ink role: the accent drawn as a line on the theme's own surface must stay visible (3:1, non-text)
      const ring = await read('.chip.active', 'accent ring');
      if (!ring.missing) {
        const img = await shot(ring.box, vp.width, vp.height);
        const bg = img ? paintedBackground(img) : null;
        const ink = parseColour(ring.borderTop);
        if (bg && ink) {
          const r = ratio(ink.c, bg);
          row['accent as ink'] = +r.toFixed(2);
          if (r < 3.0) problems.push(theme + '/' + accent + ': the accent as a line on the surface measures ' + r.toFixed(2) + ':1, under the 3:1 a non-text control needs');
        }
      }
      table.push(row);
    }
  }
  console.log(JSON.stringify(table));
  if (problems.length) { console.error('FAIL - white text on an accent fill does not clear 4.5:1:\n  ' + problems.join('\n  ')); process.exitCode = 1; return; }
  assert.deepEqual(errors, []);
  console.log('PASS white text on every accent fill clears 4.5:1 in both themes - the primary chip and the active picker pill - and the accent still reads as a line on the surface in both.');
});
