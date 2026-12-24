// Round 13816 (w17): the section picker's own button paints a background, so its label is readable in dark theme.
//
// Measured on the tip at the current main, 320 wide with larger text on: #secAllOpen is the only .feat in its row that is
// a <button> (every other is an <a>), and .feat sets color, border and padding but no background - so the browser's own
// button face showed through. Chrome paints that face #6B6B6B in dark theme and the chip's text is var(--ink2)
// rgb(188,180,183), which measures 2.60:1 at 13 px. In light theme the same chip is #EFEFEF with rgb(90,84,87) text at
// 5.96:1 and passes, which is why this only ever showed in dark theme - and why the chip read as a disabled control among
// dark pills.
const assert = require('node:assert/strict');
// A PNG reader for a Chrome screenshot: 8-bit RGB or RGBA, non-interlaced, one IDAT chain. Inlined so the guard carries
// no second file.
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
function contrast(a, b) { const la = lum(a), lb = lum(b); const hi = Math.max(la, lb), lo = Math.min(la, lb); return (hi + 0.05) / (lo + 0.05); }

// The painted background of a box and the painted colour of its text, from the screenshot itself.
function painted(img, box) {
  const x0 = Math.max(0, Math.round(box.x)), y0 = Math.max(0, Math.round(box.y));
  const x1 = Math.min(img.width, Math.round(box.x + box.width)), y1 = Math.min(img.height, Math.round(box.y + box.height));
  if (x1 - x0 < 4 || y1 - y0 < 6) return null;
  const counts = new Map();
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (y * img.width + x) * img.bpp;
    const k = (img.data[i] << 16) | (img.data[i + 1] << 8) | img.data[i + 2];
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  let total = 0, bgKey = 0, bgN = 0;
  for (const [k, n] of counts) { total += n; if (n > bgN) { bgN = n; bgKey = k; } }
  if (total < 20 || bgN < total * 0.25) return null;
  const bg = [(bgKey >> 16) & 255, (bgKey >> 8) & 255, bgKey & 255];
  const lb = lum(bg);
  const ranked = [...counts.entries()].filter(([k]) => {
    const c = [(k >> 16) & 255, (k >> 8) & 255, k & 255];
    return Math.abs(lum(c) - lb) >= 0.02;
  }).map(([k, n]) => { const c = [(k >> 16) & 255, (k >> 8) & 255, k & 255]; return { c, n, d: Math.abs(lum(c) - lb) }; });
  if (!ranked.length) return null;
  ranked.sort((a, b) => b.d * b.n - a.d * a.n);
  const ink = [], target = total * 0.06;
  let acc = 0;
  for (const r of ranked) { ink.push(r); acc += r.n; if (acc >= target) break; }
  ink.sort((a, b) => lum(a.c) - lum(b.c));
  const half = ink.reduce((s, r) => s + r.n, 0) / 2;
  let run = 0, inkC = ink[ink.length - 1].c;
  for (const r of ink) { run += r.n; if (run >= half) { inkC = r.c; break; } }
  return { bg, ink: inkC, contrast: contrast(inkC, bg), coverage: bgN / total };
}

// A screenshot of one box, clamped to the viewport so a chip that is partly off-screen is still measurable.
async function shotOf(page, box, vw, vh) {
  const x = Math.max(0, Math.min(Math.round(box.x), vw - 4));
  const y = Math.max(0, Math.min(Math.round(box.y), vh - 4));
  const w = Math.max(0, Math.min(Math.round(box.width), vw - x));
  const h = Math.max(0, Math.min(Math.round(box.height), vh - y));
  if (w < 4 || h < 6) return null;
  return page.screenshot({ clip: { x, y, width: w, height: h } });
}

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.addInitScript(() => {
    try { localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] })); } catch (e) {}
  });
  await boot();
  await p.waitForTimeout(1600);
  await p.setViewportSize({ width: 320, height: 900 });

  const setTheme = async (theme) => {
    await p.evaluate((t) => { const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); pr.theme = t; pr.bigText = true; pr.lang = 'en'; localStorage.setItem('vp-prefs.v1', JSON.stringify(pr)); }, theme);
    await p.reload();
    await p.waitForTimeout(1500);
  };

  const problems = [];
  const seen = {};
  for (const theme of ['dark', 'light']) {
    await setTheme(theme);
    const m = await p.evaluate(() => {
      const chip = document.getElementById('secAllOpen');
      if (!chip) return { missing: '#secAllOpen is not on the page' };
      chip.scrollIntoView({ block: 'center' });
      const row = chip.parentElement;
      const b = chip.getBoundingClientRect();
      const cs = getComputedStyle(chip);
      const peers = [...(row ? row.querySelectorAll('.feat') : [])].filter((e) => e !== chip).map((e) => {
        const r = e.getBoundingClientRect(); const c = getComputedStyle(e);
        return { tag: e.tagName.toLowerCase(), text: (e.textContent || '').trim().slice(0, 20), bg: c.backgroundColor, color: c.color, cls: String(e.className || ''), box: { x: r.left, y: r.top, width: r.width, height: r.height } };
      });
      return { theme: document.documentElement.getAttribute('data-theme'), tag: chip.tagName.toLowerCase(),
        computedBg: cs.backgroundColor, computedColor: cs.color, fontSize: parseFloat(cs.fontSize), fontWeight: cs.fontWeight,
        box: { x: b.left, y: b.top, width: b.width, height: b.height }, text: (chip.textContent || '').trim(), peers };
    });
    if (m.missing) { problems.push(theme + ': ' + m.missing); continue; }
    if (m.theme !== theme) problems.push(theme + ': the page did not switch theme (data-theme is ' + m.theme + ')');
    // the reason: a .feat must not paint a background of its own, so a button and a link in the row look the same
    if (m.computedBg !== 'rgba(0, 0, 0, 0)' && m.computedBg !== 'transparent') problems.push(theme + ': #secAllOpen paints its own background (' + m.computedBg + ') - the browser button face shows through .feat, which sets none');
    // the row: the picker's own button and its inactive siblings must paint the same background, so the odd one out is
    // what fails - absence alone would stay green if a later change gave the anchors a pill and left the button bare
    const inactive = m.peers.filter((x) => !/\bactive\b/.test(x.cls));
    if (inactive.length) {
      const bgs = new Set([m.computedBg].concat(inactive.map((x) => x.bg)));
      if (bgs.size > 1) problems.push(theme + ': the row\'s inactive items do not share one background - #secAllOpen paints ' + m.computedBg + ' while ' + inactive.map((x) => '"' + x.text + '" paints ' + x.bg).join(', '));
    }
    // the symptom, from pixels: the label against what is actually behind it
    const vp = p.viewportSize();
    const shot = await shotOf(p, m.box, vp.width, vp.height);
    const img = shot ? decodePng(shot) : null;
    const pm = img ? painted(img, { x: 0, y: 0, width: img.width, height: img.height }) : null;
    const need = (m.fontSize >= 24 || (m.fontSize >= 18.66 && /^(700|800|900|bold)$/.test(String(m.fontWeight)))) ? 3.0 : 4.5;
    seen[theme] = { computedBg: m.computedBg, fontSize: m.fontSize, painted: pm };
    if (!pm) problems.push(theme + ': the chip box had no readable background or ink to measure');
    else if (pm.contrast < need) problems.push(theme + ': the chip\'s label measures ' + pm.contrast.toFixed(2) + ':1 against what is behind it (' + need.toFixed(1) + ':1 needed at ' + m.fontSize + ' px) - ink rgb(' + pm.ink.join(',') + ') on rgb(' + pm.bg.join(',') + ')');
    // the row's other chips, so a fix that only moves the problem along the row is caught
    for (const peer of m.peers) {
      // a chip that runs past the viewport edge has no complete painted box to sample, so it is named and skipped
      if (peer.box.x < 0 || peer.box.x + peer.box.width > vp.width) { seen[theme].skipped = (seen[theme].skipped || []).concat(peer.text); continue; }
      const ps = await shotOf(p, peer.box, vp.width, vp.height);
      if (!ps) continue;
      const pimg = decodePng(ps);
      const ppm = painted(pimg, { x: 0, y: 0, width: pimg.width, height: pimg.height });
      if (ppm && ppm.contrast < 4.5) problems.push(theme + ': the chip "' + peer.text + '" beside it measures ' + ppm.contrast.toFixed(2) + ':1');
    }
  }
  console.log(JSON.stringify(seen).slice(0, 900));
  if (problems.length) { console.error('FAIL - the section picker\'s first chip cannot be read in dark theme:\n  ' + problems.join('\n  ')); process.exitCode = 1; return; }
  assert.deepEqual(errors, []);
  console.log('PASS the section picker\'s "All 21" chip paints no background of its own, so its label is readable in dark theme and in light theme at 320 with larger text, and its neighbours in the row are readable too.');
});
