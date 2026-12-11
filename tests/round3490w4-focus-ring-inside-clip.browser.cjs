const fx=require('./vp-fixtures.cjs');
const assert = require('node:assert/strict');
const fs = require('fs');
const zlib = require('zlib');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3490: every collapsible section body clips its contents (`.sec-body-in { overflow: hidden }`,
// which is what makes the collapse animation work). A control sitting flush against that clip edge
// drew its keyboard focus ring 2px outside its own edge, so the ring's outer side was cut away and a
// keyboard reader saw an open ring on the left or right. Controls inside a section body now draw the
// ring just inside their edge, which the clip cannot reach; controls outside one keep the outward ring.

function decodePNG(file) {
  const buf = fs.readFileSync(file);
  let off = 8, w = 0, h = 0, depth = 0, ctype = 0, inter = 0;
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
  assert.ok(ch, 'screenshot is RGB or RGBA, got colour type ' + ctype);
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

// Pixels that change between the resting control and the same control with keyboard focus on it.
// The band is anchored on the control's own edge: 8px of clip, so its edge sits at column 8.
async function ringPaint(sel, side) {
  const g = await p.evaluate(s => {
    const e = document.querySelector(s);
    if (!e) return null;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    e.scrollIntoView({ block: 'center', behavior: 'instant' });
    const b = e.getBoundingClientRect();
    return { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), h: Math.round(b.height) };
  }, sel);
  assert.ok(g, sel + ' is on the page');
  const clip = { x: side === 'L' ? Math.max(0, g.l - 8) : g.r - 8, y: Math.max(0, g.t - 2), width: 16, height: g.h + 4 };
  await p.waitForTimeout(140);
  await p.screenshot({ path: '/tmp/w4-3490-rest.png', clip });
  await p.evaluate(s => document.querySelector(s).focus(), sel);
  await p.waitForTimeout(260);
  await p.screenshot({ path: '/tmp/w4-3490-focus.png', clip });
  const A = decodePNG('/tmp/w4-3490-rest.png'), B = decodePNG('/tmp/w4-3490-focus.png');
  assert.equal(A.width, B.width, 'both crops are the same size');
  assert.equal(A.height, B.height, 'both crops are the same size');
  const y0 = Math.round(A.height * 0.3), y1 = Math.round(A.height * 0.7);
  const count = (from, to) => {
    let n = 0;
    for (let x = from; x <= to; x++) for (let y = y0; y <= y1; y++) {
      const a = A.at(x, y), b = B.at(x, y);
      if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) > 40) n++;
    }
    return n;
  };
  // inside: the 7px band just inside the control's edge, wherever the ring sits in it. outside: the
  // 7px band beyond the edge. The play button draws its ring 1-2px inside rather than 3-5px, so a
  // fixed 4px window missed it entirely and reported a ring that was there.
  return side === 'L'
    ? { inside: count(9, 15), outside: count(1, 7), geo: g }
    : { inside: count(1, 7), outside: count(9, 15), geo: g };
}

await p.setViewportSize({ width: 390, height: 844 });
await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
await p.waitForTimeout(1500);
// Focus must not be measured mid-animation: the app smooth-scrolls, so pin it for the measurement.
await p.evaluate(() => {
  const s = document.createElement('style');
  s.textContent = 'html,html *{scroll-behavior:auto !important}';
  document.head.appendChild(s);
});

// 1. Focusing a flush control must not move anything.
const pos = () => p.evaluate(() => {
  const o = { doc: document.documentElement.scrollHeight, sy: Math.round(scrollY) };
  for (const id of ['dlQAllBtn', 'dlBulkMp3', 'lpPlayPauseBtn']) {
    const b = document.getElementById(id).getBoundingClientRect();
    o[id] = [Math.round(b.left), Math.round(b.top + scrollY), Math.round(b.width), Math.round(b.height)];
  }
  return o;
});
// put the card on screen first: focusing an off-screen control scrolls the page, and the lazy
// sections that load on the way down would move everything and look like a focus shift
await p.evaluate(() => document.getElementById('dlQAllBtn').scrollIntoView({ block: 'center', behavior: 'instant' }));
await p.waitForTimeout(500);
await p.evaluate(() => document.activeElement && document.activeElement.blur());
await p.waitForTimeout(250);
const rest = await pos();
await p.evaluate(() => document.getElementById('dlQAllBtn').focus());
await p.waitForTimeout(250);
const focused = await pos();
assert.deepEqual(focused, rest, 'focusing the chip moved the page or the controls around it');

// 2. The chip that used to lose its right-hand ring, and a checkbox and player button flush on the left.
const cases = [['#dlQAllBtn', 'R', 'the Queue links chip'], ['#dlBulkMp3', 'L', 'the bulk-mp3 checkbox'], ['#lpPlayPauseBtn', 'L', 'the player play button']];
for (const [sel, side, name] of cases) {
  const m = await ringPaint(sel, side);
  const where = side === 'L' ? 'left' : 'right';
  // a 2px ring over the middle 40% of the control: the floor scales with the control's own height
  const floor = Math.max(6, Math.round(m.geo.h * 0.3));
  assert.ok(m.inside >= floor, name + ' shows no focus ring on its ' + where + ' side (' + m.inside + ' changed pixels in the band just inside its edge, floor ' + floor + '); the ring is still being clipped away by the section body');
}

// 2. A control outside any collapsible body keeps the outward ring it has today.
const guard = await ringPaint('#featNav .feat', 'R');
assert.ok(guard.outside >= 25, 'the band chip outside a section body no longer paints its ring outside its edge (' + guard.outside + ' changed pixels)');

assert.deepEqual(errors, []);
console.log('PASS: the focus ring is no longer clipped by the section body - the flush chip, the flush checkbox and the flush player button each paint the ring inside their own edge, nothing moves when they take focus, and a control outside a section body still paints its ring outward.');
});
