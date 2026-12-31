// Round 13839 (w17): the accent used as link text has its own token, dark enough for the card it sits on.
//
// Measured on the tip at the current main: three rules wrote links in var(--teal) - .info-meta a/.info-yt, #dlSubs a and
// .dl-q-item a. That token is chosen so WHITE TEXT clears 4.5:1 on it (round 13829), which is the opposite pull from a
// link that has to be dark enough for a pale card: #36816f measures 4.13:1 on the page and 4.64:1 on a white card, under
// 4.5:1 for text on the page; and in dark theme two of the three rules have no override at all, so they fall back to the
// fill token - 3.72:1 on the dark card.
//
// Why this guard measures the token and not the links: all three rules need state this box cannot produce offline - the
// info card needs YouTube metadata, the subtitle links need a finished subtitle download, and .dl-q-item a needs a
// finished download with a file URL (a seeded queue row paints as .dl-q-item with no anchor at all). An earlier version
// of this guard measured those elements, found none, and printed PASS on an empty table. So the guard measures what the
// rules paint - the token, against the app's own painted surfaces - and separately asserts that the three rules read it.
// The floor is structural: it fails when any of the three rules does not declare the token, and when any token does not
// clear 4.5:1 on both painted surfaces.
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
function parseColour(s) { const m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/.exec(s || ''); return m ? { c: [+m[1], +m[2], +m[3]], a: m[4] === undefined ? 1 : +m[4] } : null; }
function paintedBackground(img) {
  const counts = new Map();
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
    const i = (y * img.width + x) * img.bpp; const k = (img.data[i] << 16) | (img.data[i + 1] << 8) | img.data[i + 2];
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  let k0 = 0, n0 = 0, total = 0;
  for (const [k, n] of counts) { total += n; if (n > n0) { n0 = n; k0 = k; } }
  if (!total || n0 < total * 0.06) return null;   // a card strip holds text and borders too; the modal colour is still the surface
  return [(k0 >> 16) & 255, (k0 >> 8) & 255, k0 & 255];
}

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.addInitScript(() => {
    try { localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] })); } catch (e) {}
  });
  await boot();
  await p.waitForTimeout(1600);
  await p.setViewportSize({ width: 320, height: 900 });
  const vp = p.viewportSize();

  const surface = async (sel, label) => p.evaluate(({ sel }) => {
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    const el = document.querySelector(sel);
    if (!el) return { missing: sel };
    el.scrollIntoView({ block: 'center' });
    const b = el.getBoundingClientRect();
    return { box: { x: b.left + 2, y: b.top + 2, width: Math.max(0, b.width - 4), height: Math.max(0, Math.min(60, b.height - 4)) } };
  }, { sel });

  const table = [], problems = [];
  // the rules must read the token: a structural floor, so a rule that keeps the fill token cannot pass
  const rules = await p.evaluate(() => {
    const want = ['.info-meta a', '.info-yt', '#dlSubs a', '.dl-q-item a'];
    const seen = {};
    for (const sheet of document.styleSheets) {
      let list; try { list = sheet.cssRules; } catch (e) { continue; }
      for (const r of list) {
        if (!r.selectorText || !r.style) continue;
        for (const w of want) if (r.selectorText.includes(w)) {
          seen[w] = seen[w] || [];
          if (r.style.getPropertyValue('color')) seen[w].push(r.style.getPropertyValue('color').trim());
        }
      }
    }
    return seen;
  });
  for (const w of ['.info-meta a', '.info-yt', '#dlSubs a', '.dl-q-item a']) {
    const decls = rules[w] || [];
    if (!decls.length) { problems.push('the rule ' + w + ' declares no colour at all'); continue; }
    if (!decls.some((d) => d.indexOf('--teal-link') !== -1)) problems.push('the rule ' + w + ' still paints ' + decls.join(' / ') + ' instead of var(--teal-link)');
  }

  for (const theme of ['light', 'dark']) {
    for (const accent of ['default', 'blue', 'purple', 'orange', 'pink']) {
      await p.evaluate(({ theme, accent }) => {
        document.documentElement.setAttribute('data-theme', theme);
        if (accent === 'default') document.documentElement.removeAttribute('data-accent');
        else document.documentElement.setAttribute('data-accent', accent);
      }, { theme, accent });
      await p.waitForTimeout(600);
      const row = { theme, accent };
      const token = await p.evaluate(() => {
        const v = getComputedStyle(document.documentElement).getPropertyValue('--teal-link').trim();
        const probe = document.createElement('span'); probe.style.color = v; document.body.appendChild(probe);
        const c = getComputedStyle(probe).color; probe.remove();
        return { raw: v, colour: c };
      });
      if (!token.raw) { problems.push(theme + '/' + accent + ': --teal-link is not defined at all, so the three rules paint whatever falls back'); continue; }
      const col = parseColour(token.colour);
      if (!col) { problems.push(theme + '/' + accent + ': --teal-link is not a colour (' + token.raw + ' -> ' + token.colour + ')'); continue; }
      for (const [sel, label] of [['#library', 'library card'], ['#player', 'player card']]) {
        const s = await surface(sel);
        if (s.missing) { problems.push(theme + '/' + accent + ': the ' + label + ' is not on the page'); continue; }
        const x = Math.max(0, Math.min(Math.round(s.box.x), vp.width - 4)), y = Math.max(0, Math.min(Math.round(s.box.y), vp.height - 4));
        const w = Math.max(0, Math.min(Math.round(s.box.width), vp.width - x)), h = Math.max(0, Math.min(Math.round(s.box.height), vp.height - y));
        if (w < 4 || h < 6) { problems.push(theme + '/' + accent + ': the ' + label + ' had no painted box to sample'); continue; }
        const img = decodePng(await p.screenshot({ clip: { x, y, width: w, height: h } }));
        const bg = paintedBackground(img);
        if (!bg) { problems.push(theme + '/' + accent + ': the ' + label + ' painted no single background to measure'); continue; }
        const r = ratio(col.c, bg);
        row[label] = +r.toFixed(2);
        if (r < 4.5) problems.push(theme + '/' + accent + ': --teal-link ' + token.raw + ' measures ' + r.toFixed(2) + ':1 on the ' + label + ' (rgb(' + bg.join(',') + ')) - under 4.5:1 for link text');
      }
      table.push(row);
    }
  }
  console.log(JSON.stringify(table));
  if (problems.length) {
    console.error('FAIL - the accent as link text is not readable on the card:\n  ' + problems.join('\n  '));
    console.error('This guard proves two things and no more: that each of the four link rules declares var(--teal-link), and that the token clears 4.5:1 on the app\'s own painted card surfaces. It does not prove those elements paint the token - each needs a state this box cannot produce offline (YouTube metadata for the info link, a finished subtitle download for #dlSubs a, a finished download with a file URL for .dl-q-item a), and a green here is not evidence about them.');
    process.exitCode = 1; return;
  }
  assert.deepEqual(errors, []);
  console.log('PASS the accent as link text has its own token, all three link rules read it, and it clears 4.5:1 on the painted cards in both themes for every accent.');
});
