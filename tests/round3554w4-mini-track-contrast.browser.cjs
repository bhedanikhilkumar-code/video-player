/* Round 3554: the mini player's progress track was the soft surface colour, which on the white dock is
   about 1.1:1 - the seek control had no visible extent until something had been played into it. WCAG
   1.4.11 asks 3:1 for the parts of a control needed to see it. Measured from the painted pixels of the
   dock in both themes, not from computed styles: the track is the strip row that differs from the dock's
   own background, and the background is the plain row under it. */
const zlib = require('zlib');
const fx = require('./vp-fixtures.cjs');
function decodePNG(buf) {
  let pos = 8, w = 0, h = 0, colorType = 6, idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.slice(pos + 8, pos + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); colorType = data[9]; }
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    pos += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const bpp = colorType === 6 ? 4 : 3, stride = w * bpp, out = Buffer.alloc(h * stride);
  let p = 0;
  for (let y = 0; y < h; y++) {
    const f = raw[p++], row = raw.slice(p, p + stride); p += stride;
    const prev = y > 0 ? out.slice((y - 1) * stride, y * stride) : Buffer.alloc(stride);
    const cur = out.slice(y * stride, (y + 1) * stride);
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
      let v = row[x];
      if (f === 1) v = (v + a) & 255; else if (f === 2) v = (v + b) & 255; else if (f === 3) v = (v + ((a + b) >> 1)) & 255;
      else if (f === 4) { const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); v = (v + (pa <= pb && pa <= pc ? a : (pb <= pc ? b : c))) & 255; }
      cur[x] = v;
    }
  }
  return { w, h, px: (x, y) => { const i = y * stride + x * bpp; return [out[i], out[i + 1], out[i + 2]]; } };
}
const lum = (c) => { const f = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100; };
require('./round538-harness.cjs')(async ({ p }) => {
  const rows = [];
  // round 3562: the four modes that can repaint the dock are measured too - a theme is not the only
  // thing that changes what the track sits on.
  const configs = [{ name: 'light', prefs: { theme: 'light' } }, { name: 'dark', prefs: { theme: 'dark' } },
    { name: 'high contrast light', prefs: { highContrast: true } }, { name: 'high contrast dark', prefs: { highContrast: true, theme: 'dark' } },
    { name: 'easy read', prefs: { easyRead: true } }, { name: 'big text', prefs: { bigText: true } }];
  for (const cfg of configs) {
    const theme = cfg.name;
    await p.setViewportSize({ width: 844, height: 390 });
    await p.evaluate((prefs) => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify(Object.assign({ lang: 'en', langPick360: true, lowFxHinted: true }, prefs))); }, cfg.prefs);
    await p.goto('http://localhost:8538/?cb=trk' + encodeURIComponent(theme), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(600);
    await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
    await p.fill('#linkInput', 'dQw4w9WgXcQ');
    await p.click('#loadBtn');
    await p.waitForTimeout(1500);
    let mini = false;
    for (let i = 0; i < 30; i++) { await p.evaluate(() => window.scrollBy(0, 400)); await p.waitForTimeout(100); mini = await p.evaluate(() => !!document.querySelector('#playerDock.is-mini')); if (mini) break; }
    if (!mini) { console.log('FAIL the mini dock never opened (' + theme + ')'); process.exitCode = 1; return; }
    await p.waitForTimeout(900);
    const geo = await p.evaluate(() => {
      const d = document.querySelector('#playerDock').getBoundingClientRect();
      const b = document.querySelector('#miniBar').getBoundingClientRect();
      return { x: Math.round(d.left), y: Math.round(d.top), width: Math.round(d.width), height: Math.round(d.height),
        barLeft: Math.round(b.left - d.left), barTop: Math.round(b.top - d.top), barW: Math.round(b.width), barH: Math.round(b.height) };
    });
    const png = decodePNG(await p.screenshot({ clip: { x: geo.x, y: geo.y, width: geo.width, height: geo.height } }));
    const mid = geo.barTop + Math.floor(geo.barH / 2);
    const track = png.px(geo.barLeft + 30, mid);
    const bg = png.px(geo.barLeft + 30, geo.barTop + 1);
    rows.push({ theme, track, bg, ratio: ratio(track, bg) });
  }
  console.log('TRACK ' + JSON.stringify(rows));
  const bad = rows.filter((r) => r.ratio < 3);
  if (bad.length) { bad.forEach((r) => console.log('FAIL ' + r.theme + ': the track is ' + r.ratio + ':1 against the dock (' + r.track + ' on ' + r.bg + ')')); process.exitCode = 1; return; }
  console.log('PASS 3554: the mini seek track is ' + rows.map((r) => r.ratio + ':1 (' + r.theme + ')').join(', ') + ', 3:1 or better');
});
