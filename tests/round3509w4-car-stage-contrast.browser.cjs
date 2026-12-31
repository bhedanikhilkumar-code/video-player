const fx=require('./vp-fixtures.cjs');
const assert = require('node:assert/strict');
const fs = require('fs');
const zlib = require('zlib');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3509: the stage's backdrop is 72% dark, which reads well over a dark page and not over the light
// theme's white one - the exit chip's 15px label measured 4.27:1 there, under the 4.5 floor for text that
// size. The light theme gets a darker stage. This test measures the stage in every theme, at the narrowest
// landscape phone, and in Hindi, where the labels are longer, and checks the focus ring is visible over it.

function decodePNG(file) {
  const buf = fs.readFileSync(file);
  let off = 8, w = 0, h = 0, ctype = 0, depth = 0, inter = 0;
  const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); depth = data[8]; ctype = data[9]; inter = data[12]; }
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    off += 12 + len;
  }
  assert.equal(depth, 8, 'screenshot is 8-bit');
  assert.equal(inter, 0, 'screenshot is not interlaced');
  const ch = ctype === 6 ? 4 : ctype === 2 ? 3 : 0;
  assert.ok(ch, 'screenshot is RGB or RGBA');
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * ch;
  const out = Buffer.alloc(h * stride);
  let q = 0;
  for (let y = 0; y < h; y++) {
    const f = raw[q++];
    const line = raw.subarray(q, q + stride); q += stride;
    const cur = out.subarray(y * stride, (y + 1) * stride);
    const prev = y ? out.subarray((y - 1) * stride, y * stride) : null;
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? cur[x - ch] : 0;
      const b = prev ? prev[x] : 0;
      const c = (prev && x >= ch) ? prev[x - ch] : 0;
      let v = line[x];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) {
        const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c);
        v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c);
      }
      cur[x] = v & 255;
    }
  }
  return { width: w, height: h, at(x, y) { const i = y * stride + x * ch; return [out[i], out[i + 1], out[i + 2]]; } };
}
const lum = px => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(px[0]) + 0.7152 * f(px[1]) + 0.0722 * f(px[2]); };
const clipOf = async sel => p.evaluate(s => {
  const e = document.querySelector(s);
  const b = e.getBoundingClientRect();
  return { x: Math.round(b.left), y: Math.round(b.top), width: Math.round(b.width), height: Math.round(b.height) };
}, sel);
async function contrastOf(sel, tag) {
  const c = await clipOf(sel);
  assert.ok(c.width > 8 && c.height > 8, tag + ': the element has no box to measure');
  await p.screenshot({ path: '/tmp/w4-3509-' + tag + '.png', clip: c });
  const img = decodePNG('/tmp/w4-3509-' + tag + '.png');
  const ls = [];
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) ls.push(lum(img.at(x, y)));
  ls.sort((a, b) => a - b);
  const lo = ls[Math.floor(ls.length * 0.05)], hi = ls[Math.floor(ls.length * 0.95)];
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}
async function ringPixels(sel, tag) {
  const c = await clipOf(sel);
  const box = { x: Math.max(0, c.x - 8), y: Math.max(0, c.y - 8), width: c.width + 16, height: c.height + 16 };
  await p.evaluate(s => document.activeElement && document.activeElement.blur(), sel);
  await p.waitForTimeout(160);
  await p.screenshot({ path: '/tmp/w4-3509-' + tag + '-rest.png', clip: box });
  await p.evaluate(s => document.querySelector(s).focus(), sel);
  await p.waitForTimeout(260);
  await p.screenshot({ path: '/tmp/w4-3509-' + tag + '-on.png', clip: box });
  const A = decodePNG('/tmp/w4-3509-' + tag + '-rest.png'), B = decodePNG('/tmp/w4-3509-' + tag + '-on.png');
  let changed = 0;
  for (let y = 0; y < A.height; y++) for (let x = 0; x < A.width; x++) {
    const a = A.at(x, y), b = B.at(x, y);
    if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) > 40) changed++;
  }
  return changed;
}

await p.setViewportSize({ width: 844, height: 390 });
await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
await p.waitForTimeout(1800);
await p.evaluate(() => {
  const b = document.getElementById('carBtn287');
  b.scrollIntoView({ block: 'center', behavior: 'instant' });
  b.focus();
  b.click();
});
await p.waitForTimeout(700);
assert.ok(await p.evaluate(() => !!document.getElementById('vpCar287')), 'car mode did not open');

// 1. Every theme: the exit chip's small label and the strip's large glyphs, and a ring that shows.
for (const [name, theme, oled] of [['light', null, false], ['dark', 'dark', false], ['oled', 'dark', true]]) {
  await p.evaluate(([t, o]) => {
    const r = document.documentElement;
    r.removeAttribute('data-theme'); r.classList.remove('oled');
    if (t) r.setAttribute('data-theme', t);
    if (o) r.classList.add('oled');
  }, [theme, oled]);
  await p.waitForTimeout(350);
  const exit = await contrastOf('#vpCar287 .car-exit', 'exit-' + name);
  assert.ok(exit >= 4.5, name + ': the exit chip\'s label is ' + exit + ':1, under the 4.5 floor for its size');
  const strip = await contrastOf('#vpCar287 .car-play', 'play-' + name);
  assert.ok(strip >= 3, name + ': the strip\'s play glyph is ' + strip + ':1, under the 3 floor for its size');
  const ringExit = await ringPixels('#vpCar287 .car-exit', 'ring-exit-' + name);
  assert.ok(ringExit >= 30, name + ': focusing the exit chip changes only ' + ringExit + ' pixels - no ring to see');
  const ringPlay = await ringPixels('#vpCar287 .car-play', 'ring-play-' + name);
  assert.ok(ringPlay >= 30, name + ': focusing the play control changes only ' + ringPlay + ' pixels - no ring to see');
}

// 2. The narrowest landscape phone, in Hindi where the labels are longer.
await p.evaluate(() => { const r = document.documentElement; r.removeAttribute('data-theme'); r.classList.remove('oled'); });
await p.setViewportSize({ width: 568, height: 320 });
await p.waitForTimeout(500);
await p.evaluate(() => { if (window.__vpSetLangOnce) window.__vpSetLangOnce('hi'); });
await p.waitForTimeout(1800);
const hi = await p.evaluate(() => {
  const ov = document.getElementById('vpCar287');
  if (!ov) return { open: false };
  const exit = ov.querySelector('.car-exit');
  const b = exit.getBoundingClientRect();
  return {
    open: true,
    label: (exit.textContent || '').trim(),
    clipped: exit.scrollWidth - exit.clientWidth,
    inside: b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth,
    w: Math.round(b.width), h: Math.round(b.height),
  };
});
assert.ok(hi.open, 'the stage closed when the viewport changed');
assert.ok(/[\u0900-\u097F]/.test(hi.label), 'the exit chip is not Hindi: ' + hi.label);
assert.equal(hi.clipped, 0, 'the Hindi exit label is clipped at 568x320');
assert.ok(hi.inside, 'the exit chip is off screen at 568x320');
assert.ok(hi.h >= 44, 'the exit chip is ' + hi.h + 'px tall at 568x320');
const hiExit = await contrastOf('#vpCar287 .car-exit', 'exit-hi');
assert.ok(hiExit >= 4.5, 'Hindi at 568x320: the exit chip\'s label is ' + hiExit + ':1, under the 4.5 floor');

assert.deepEqual(errors, []);
console.log('PASS: the stage\'s exit chip clears 4.5:1 and its strip glyphs clear 3:1 in light, dark and OLED, both take a visible focus ring, and the Hindi label fits and holds contrast at 568x320.');
});
