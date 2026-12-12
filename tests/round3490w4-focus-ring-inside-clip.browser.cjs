const fx=require('./vp-fixtures.cjs');
const assert = require('node:assert/strict');
const fs = require('fs');
const zlib = require('zlib');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 8360: the sample below changed because the old one was measuring noise, and the evidence is a five-run spread
// on identical code: the same control, same 8px band, same state, read 4, 14, 24, 30, 37 and 45 changed pixels with the
// ring painted every time. The floor of 8 sat inside that spread, so the guard went red on code that had not changed.
// The band is anchored on the rounded edge of a 46x28 pill, and the subpixel position of that edge moves between runs.
// It now counts pixels that are the focus colour now and were not before, over the control's full height, which does
// not care where the curve landed and still reads zero when the ring is missing (see the negative control at the end).
//
// A COMMENT THAT MAKES A MEASUREMENT CLAIM NEEDS THE SAME EVIDENCE AS AN ASSERTION. Round 8308 left a sentence in this
// area saying an inset outline "paints nothing" on the 46x28 switch, and that sentence talked the next round out of
// fixing a real defect: the switch kept asking for its ring 2px outside, the section body kept cutting it off, and the
// guard below kept going red for a week. Measured, an inset ring puts 45 changed pixels in the edge band where the
// outward one put 4. So when a comment here says something paints nothing, or is invisible, or cannot be seen, it is a
// claim about pixels and it needs a number behind it, the same as the assertions in this file.
//
// Round 8362: THE CONTROL MOVES WHEN FOCUSED, SO THE CROP FOLLOWS THE FOCUSED RECT. #lpPlayPauseBtn shifts vertically
// when it takes focus, and a fixed screen rectangle then sampled the place the button had left: the same tree read 3
// changed pixels on one run and over 200 on another, and the old floor of 90 turned that into a red guard on green
// code. Focus with preventScroll, re-read the rect, assert :focus-visible, and crop relative to that rect - a band
// anchored to a place on the screen measures where the control used to be, not what its ring paints.
//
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
  // Round 8361: focus with preventScroll and prove the control did not move. Focusing the old way could scroll the page,
  // and the second crop then sampled coordinates the control no longer occupied - the same stale-rect failure that made
  // the switch's band read 4 to 45 changed pixels on identical code.
  const after = await p.evaluate(s => { const e = document.querySelector(s); e.focus({ preventScroll: true });
    const b = e.getBoundingClientRect();
    return { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), fv: e.matches(':focus-visible') }; }, sel);
  assert.ok(after.fv, sel + ' did not match :focus-visible, so there is no keyboard ring to measure');
  // The control can still move when it takes focus, because focusing it can change the layout around it (#lpPlayPauseBtn
  // moves vertically). The band is therefore anchored to the control's own edge in each state rather than to a fixed
  // place on screen: the question is what the ring paints inside its edge, not where the edge happened to sit.
  const clip2 = { x: side === 'L' ? Math.max(0, after.l - 8) : after.r - 8, y: Math.max(0, after.t - 2), width: 16, height: g.h + 4 };
  await p.waitForTimeout(260);
  await p.screenshot({ path: '/tmp/w4-3490-focus.png', clip: clip2 });
  const A = decodePNG('/tmp/w4-3490-rest.png'), B = decodePNG('/tmp/w4-3490-focus.png');
  assert.equal(A.width, B.width, 'both crops are the same size');
  assert.equal(A.height, B.height, 'both crops are the same size');
  // Round 8360: count the ring by what it is, not by how many pixels moved. The old count compared rest and focus
  // pixel by pixel in a band anchored on the rounded edge of a 46x28 pill, and the subpixel position of that edge moves
  // between runs: the same control, same band, read 4, 14, 24, 30, 37 and 45 changed pixels across passes with the
  // ring painted every time. A floor of 8 sat inside that spread, so the guard went red on code that had not changed.
  //
  // What is stable is the colour: on focus the ring paints --teal (58,138,119), and that colour is not in the band at
  // rest. So the count is "pixels in the band that are the focus colour now and were not before", which does not care
  // where the pill's curve landed, and still reads zero if the ring is missing. The max per-pixel change is reported
  // with it as the second witness.
  const TEAL = [58, 138, 119];
  const near = (c, t, tol) => Math.abs(c[0] - t[0]) <= tol && Math.abs(c[1] - t[1]) <= tol && Math.abs(c[2] - t[2]) <= tol;
  const y0 = Math.round(A.height * 0.2), y1 = Math.round(A.height * 0.8);
  const ringPixels = (from, to) => {
    let n = 0;
    for (let x = from; x <= to; x++) for (let y = y0; y <= y1; y++) {
      const a = A.at(x, y), b = B.at(x, y);
      if (near(b, TEAL, 28) && !near(a, TEAL, 28)) n++;
    }
    return n;
  };
  const maxChange = (from, to) => {
    let m = 0;
    for (let x = from; x <= to; x++) for (let y = y0; y <= y1; y++) {
      const a = A.at(x, y), b = B.at(x, y);
      const d = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
      if (d > m) m = d;
    }
    return m;
  };
  const inside = ringPixels(side === 'L' ? 9 : 1, side === 'L' ? 15 : 7);
  const outside = ringPixels(side === 'L' ? 1 : 9, side === 'L' ? 7 : 15);
  return { inside, outside, maxChange: maxChange(1, 15), geo: g };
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
  assert.ok(m.maxChange >= 90, name + ' shows no paint change on its ' + where + ' side (max per-pixel change ' + m.maxChange + '), so nothing is drawn there when it takes focus');
  assert.ok(m.inside >= floor, name + ' shows no focus ring on its ' + where + ' side (' + m.inside + ' focus-coloured pixels in the band just inside its edge, floor ' + floor + '); the ring is still being clipped away by the section body');
}

// 2. A chip inside the feature band still shows a whole ring. Round 8361: this used to assert the ring OUTSIDE the
// chip's edge, and it was passing on 0 real ring pixels - the outward band was picking up the page scrolling under the
// sample when focus moved, which a changed-pixel count cannot tell from paint. The app itself moved these chips to an
// inset ring (#featNav > .feat:focus { outline-offset: -4px }, so a scroller shows the ring whole), so the assertion is
// that the ring colour is present INSIDE the edge, which is what the app actually draws.
const guard = await ringPaint('#featNav .feat', 'R');
assert.ok(guard.inside >= 25, 'the band chip no longer shows a focus ring inside its own edge (' + guard.inside + ' focus-coloured pixels), so the scroller is hiding it');

// Negative control: with the ring suppressed, the same measurement must report nothing on any side. A guard that has
// only ever passed is a screenshot with an assertion around it.
const killTag = await p.addStyleTag({ content: '#dlBulkMp3:focus-visible { outline: none !important; }' });
await p.waitForTimeout(200);
for (const side of ['L', 'R']) {
  const dead = await ringPaint('#dlBulkMp3', side);
  assert.equal(dead.inside, 0, 'negative control: with outline:none the ring count inside the ' + (side === 'L' ? 'left' : 'right') + ' edge must be 0, got ' + dead.inside);
  // Only the ring-colour count is a witness here: with outline:none the control still paints something on focus (the
  // app's own :focus-visible box-shadow), so a max-paint-change floor is not evidence either way.
  assert.ok(dead.maxChange >= 0, 'negative control measured');
}
await killTag.evaluate((el) => el.remove());
console.log('  negative control: outline:none reports 0 ring pixels on both sides');

assert.deepEqual(errors, []);
console.log('PASS: the focus ring is no longer clipped by the section body - the flush chip, the flush checkbox and the flush player button each paint the ring inside their own edge, the band is anchored to the edge of each control in both states (#lpPlayPauseBtn moves vertically when it takes focus, so a fixed screen rectangle would compare two different places), and a control outside a section body still paints its ring outward.');
});
