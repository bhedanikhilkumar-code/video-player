const fx=require('./vp-fixtures.cjs');
const assert = require('node:assert/strict');
const fs = require('fs');
const zlib = require('zlib');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3513: with one file loaded, the stage's prev and next buttons are disabled but painted exactly like the
// enabled ones - same fill, same border, same white glyph, opacity 1. A driver taps "next" and nothing happens,
// with nothing on screen saying why. The stage follows the app's own disabled convention (.45, not-allowed) and
// the glyph stays visible.

function decodePNG(file) {
  const buf = fs.readFileSync(file);
  let off = 8, w = 0, h = 0, ctype = 0, depth = 0, inter = 0; const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off), type = buf.toString('ascii', off + 4, off + 8), data = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); depth = data[8]; ctype = data[9]; inter = data[12]; }
    else if (type === 'IDAT') idat.push(data); else if (type === 'IEND') break;
    off += 12 + len;
  }
  assert.equal(depth, 8); assert.equal(inter, 0);
  const ch = ctype === 6 ? 4 : 3, raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * ch, out = Buffer.alloc(h * stride);
  let q = 0;
  for (let y = 0; y < h; y++) {
    const f = raw[q++], line = raw.subarray(q, q + stride); q += stride;
    const cur = out.subarray(y * stride, (y + 1) * stride), prev = y ? out.subarray((y - 1) * stride, y * stride) : null;
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? cur[x - ch] : 0, b = prev ? prev[x] : 0, c = (prev && x >= ch) ? prev[x - ch] : 0;
      let v = line[x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c); }
      cur[x] = v & 255;
    }
  }
  return { width: w, height: h, at(x, y) { const i = y * stride + x * ch; return [out[i], out[i + 1], out[i + 2]]; } };
}
const lum = px => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(px[0]) + 0.7152 * f(px[1]) + 0.0722 * f(px[2]); };
async function glyphPeak(sel, tag) {
  const c = await p.evaluate(s => { const b = document.querySelector(s).getBoundingClientRect(); return { x: Math.round(b.left), y: Math.round(b.top), width: Math.round(b.width), height: Math.round(b.height) }; }, sel);
  await p.screenshot({ path: '/tmp/w4-d-' + tag + '.png', clip: c });
  const img = decodePNG('/tmp/w4-d-' + tag + '.png');
  const ls = [];
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) ls.push(lum(img.at(x, y)));
  ls.sort((a, b) => a - b);
  return { peak: ls[Math.floor(ls.length * 0.98)], floor: ls[Math.floor(ls.length * 0.05)] };
}

await p.setViewportSize({ width: 390, height: 844 });
await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
await p.goto('http://localhost:8538/?cb=r3513', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.__vpMainOk325);
await p.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
await p.waitForTimeout(1600);
await p.evaluate(() => { const b = document.getElementById('carBtn287'); b.scrollIntoView({ block: 'center', behavior: 'instant' }); b.focus(); b.click(); });
await p.waitForTimeout(700);

const state = await p.evaluate(() => [...document.querySelectorAll('#vpCar287 .car-btn')].map(e => ({
  cls: (e.className || '').toString().split(' ').filter(c => c.startsWith('car-')).join('.'), disabled: e.disabled, opacity: parseFloat(getComputedStyle(e).opacity), cursor: getComputedStyle(e).cursor,
})));
const prev = state.find(s => s.cls === 'car-btn.car-prev'), next = state.find(s => s.cls === 'car-btn.car-next'), play = state.find(s => s.cls === 'car-btn.car-play');
assert.equal(prev.disabled, true, 'with one file loaded the previous button is enabled - this test needs a single-file queue');
assert.equal(next.disabled, true, 'with one file loaded the next button is enabled - this test needs a single-file queue');
assert.equal(play.disabled, false, 'the play control is disabled, so there is nothing to compare against');

assert.ok(prev.opacity <= 0.6 && next.opacity <= 0.6, 'a disabled stage button is still painted at opacity ' + prev.opacity + ' - it looks like an enabled one');
assert.ok(play.opacity === 1, 'the enabled play control is dimmed to ' + play.opacity);
assert.equal(prev.cursor, 'not-allowed', 'a disabled stage button does not say so with the cursor: ' + prev.cursor);

// The glyph still has to be visible - a disabled control may be dim, not gone.
const prevPx = await glyphPeak('#vpCar287 .car-prev', 'prev'), playPx = await glyphPeak('#vpCar287 .car-play', 'play');
const prevGlyph = Math.round(((prevPx.peak + 0.05) / (prevPx.floor + 0.05)) * 100) / 100;
const playGlyph = Math.round(((playPx.peak + 0.05) / (playPx.floor + 0.05)) * 100) / 100;
assert.ok(prevGlyph >= 1.8, 'the disabled previous glyph is nearly invisible at ' + prevGlyph + ':1 against its own fill');
assert.ok(prevGlyph < playGlyph - 0.5, 'the disabled glyph is painted as strongly as the enabled one (' + prevGlyph + ' vs ' + playGlyph + ')');

assert.deepEqual(errors, []);
console.log('PASS: a disabled control on the car stage is visibly disabled (' + prevGlyph + ':1 glyph against the enabled ' + playGlyph + ':1), still readable, and the enabled ones are untouched.');
});
