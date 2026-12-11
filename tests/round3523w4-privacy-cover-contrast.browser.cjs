const assert = require('node:assert/strict');
const fs = require('fs');
const zlib = require('zlib');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3523: the privacy cover paints its two lines in #6b6b6b on pure black - 3.88:1, under the 4.5 a
// 15px and a 13px line need. The cover is meant to look like a dark screen, but the one thing it has to say
// ("press ` to show it again") has to be readable. Both lines are a grey that clears the floor and still
// reads as a dim cover.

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

await p.setViewportSize({ width: 390, height: 844 });
await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
await p.goto('http://localhost:8538/?cb=r3523', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.__vpMainOk325);
await p.waitForTimeout(700);
await p.evaluate(() => { const o = document.getElementById('lpPickBtn'); o.scrollIntoView({ block: 'center', behavior: 'instant' }); o.focus(); });
await p.evaluate(() => document.getElementById('privBtn269').click());
await p.waitForTimeout(800);

const cover = await p.evaluate(() => {
  const d = document.getElementById('privOv269');
  if (!d) return null;
  const lines = [...d.children].map(c => {
    const b = c.getBoundingClientRect();
    return { text: (c.textContent || '').trim(), x: Math.round(b.left), y: Math.round(b.top), width: Math.round(b.width), height: Math.round(b.height), fs: parseFloat(getComputedStyle(c).fontSize), color: getComputedStyle(d).color };
  });
  return { open: d.open, bg: getComputedStyle(d).backgroundColor, lines };
});
assert.ok(cover, 'the privacy cover did not open');
assert.equal(cover.bg, 'rgb(0, 0, 0)', 'the cover is no longer black: ' + cover.bg);

for (const [i, line] of cover.lines.entries()) {
  assert.ok(line.width > 10 && line.height > 6, 'line ' + (i + 1) + ' has no box to measure');
  await p.screenshot({ path: '/tmp/w4-priv-' + i + '.png', clip: { x: line.x, y: line.y, width: line.width, height: line.height } });
  const img = decodePNG('/tmp/w4-priv-' + i + '.png');
  const ls = [];
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) ls.push(lum(img.at(x, y)));
  ls.sort((a, b) => a - b);
  const lo = ls[Math.floor(ls.length * 0.05)], hi = ls[Math.floor(ls.length * 0.95)];
  const ratio = Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
  assert.ok(ratio >= 4.5, 'line ' + (i + 1) + ' ("' + line.text.slice(0, 30) + '", ' + line.fs + 'px, ' + line.color + ' on ' + cover.bg + ') measures ' + ratio + ':1, under the 4.5 floor for text that size');
}

await p.keyboard.press('Escape');
await p.waitForTimeout(600);
assert.equal(await p.evaluate(() => !!document.getElementById('privOv269')), false, 'Escape no longer shows the page again');

assert.deepEqual(errors, []);
console.log('PASS: both lines of the privacy cover clear 4.5:1 on its black background, and Escape still brings the page back.');
});
