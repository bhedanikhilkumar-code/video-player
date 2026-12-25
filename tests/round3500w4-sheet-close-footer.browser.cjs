const assert = require('node:assert/strict');
const fs = require('fs');
const zlib = require('zlib');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3500: round 3497 pinned the sheet's Close to the bottom of the scrolling card, which left the
// row behind it split either side of the floating pill - the words ran to the pill, stopped, carried on
// past it. The pill sits in a footer bar with the card's own glass behind it now, so the list ends at
// one clean edge and nothing is half hidden.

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

await p.setViewportSize({ width: 390, height: 844 });
await p.waitForTimeout(1700);
await p.keyboard.press('?');
await p.waitForTimeout(600);

// scroll into the middle of the list, where a row is behind the footer
const geo = await p.evaluate(() => {
  const card = document.querySelector('#scHelpOverlay .sc-help-card');
  card.scrollTop = Math.round(card.scrollHeight / 2);
  const foot = document.querySelector('#scHelpOverlay .sc-help-foot');
  const close = document.getElementById('scHelpClose');
  if (!foot) return { missing: true };
  const cb = card.getBoundingClientRect(), fb = foot.getBoundingClientRect(), xb = close.getBoundingClientRect();
  if (!foot) return { missing: true };
  const cs = getComputedStyle(foot), ccs = getComputedStyle(card);
  const padL = parseFloat(ccs.paddingLeft) || 0, padR = parseFloat(ccs.paddingRight) || 0;
  return {
    contentWidth: Math.round(cb.width - padL - padR),
    card: { left: Math.round(cb.left), right: Math.round(cb.right), top: Math.round(cb.top), bottom: Math.round(cb.bottom) },
    foot: { left: Math.round(fb.left), right: Math.round(fb.right), top: Math.round(fb.top), bottom: Math.round(fb.bottom), h: Math.round(fb.height) },
    close: { left: Math.round(xb.left), right: Math.round(xb.right), top: Math.round(xb.top), bottom: Math.round(xb.bottom), h: Math.round(xb.height) },
    bg: cs.backgroundImage, bgColor: cs.backgroundColor, filter: cs.backdropFilter || cs.webkitBackdropFilter,
  };
});
assert.ok(!geo.missing, 'the sheet has no footer bar around its Close button');
assert.ok(geo.foot.h > 20, 'the footer bar has no height (' + geo.foot.h + ')');
// Round 3501 (worker 4): the bar has to reach the card's own edges, or a strip along the bottom shows the
// next row sliding under it.
assert.ok(geo.foot.right - geo.foot.left >= (geo.card.right - geo.card.left) - 4,
  'the footer bar is narrower than the card (' + (geo.foot.right - geo.foot.left) + ' vs ' + (geo.card.right - geo.card.left) + ')');
assert.ok(Math.abs(geo.foot.bottom - geo.card.bottom) <= 3,
  'the footer stops ' + (geo.card.bottom - geo.foot.bottom) + 'px above the card\'s bottom edge');
assert.ok((geo.bg && geo.bg !== 'none') || (geo.bgColor && !/rgba\(0, 0, 0, 0\)/.test(geo.bgColor)), 'the footer bar has no background of its own: ' + geo.bg + ' / ' + geo.bgColor);
assert.ok(/blur/.test(geo.filter || ''), 'the footer bar has no glass behind it: ' + geo.filter);
assert.ok(geo.close.h >= 44, 'the Close button fell under 44px (' + geo.close.h + ')');

// The row behind the bar must not show beside the pill.
await p.waitForTimeout(200);
await p.screenshot({ path: '/tmp/w4-3500-foot.png', clip: { x: geo.foot.left, y: geo.foot.top, width: geo.foot.right - geo.foot.left, height: geo.foot.h } });
const img = decodePNG('/tmp/w4-3500-foot.png');
const lum = px => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(px[0]) + 0.7152 * f(px[1]) + 0.0722 * f(px[2]); };
const ls = [];
for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) ls.push(lum(img.at(x, y)));
ls.sort((a, b) => a - b);
const median = ls[Math.floor(ls.length / 2)];
let glyph = 0, counted = 0;
// sample the middle band only: the card's rounded corners are outside the bar's paint and would read as
// "not background" for a reason that has nothing to do with the row behind the bar
const y0 = Math.round(img.height * 0.25), y1 = Math.round(img.height * 0.75);
for (let y = y0; y < y1; y++) {
  for (let x = 0; x < img.width; x++) {
    const px = geo.foot.left + x, py = geo.foot.top + y;
    // skip the pill itself: it is allowed to be a different colour
    // skip the pill and the reach of its shadow, so the metric is about the bar, not the button
    if (px >= geo.close.left - 18 && px <= geo.close.right + 18 && py >= geo.close.top - 10 && py <= geo.close.bottom + 10) continue;
    counted++;
    if (Math.abs(lum(img.at(x, y)) - median) > 0.05) glyph++;
  }
}
const frac = glyph / counted;
assert.ok(frac < 0.02, 'the row behind the footer still shows beside the Close pill (' + (frac * 100).toFixed(1) + '% of the bar outside the pill is not background)');

// Round 3502 (worker 4): the bar has to match the card in every theme, not just the two its colours were
// picked from. On the OLED theme the card is near black and the bar came out lighter than the card.
// Compared by pixels, so a gradient and a plain colour are judged the same way.
const patch = { x: geo.foot.left + 6, y: geo.foot.top + Math.round(geo.foot.h / 2) - 3, width: 6, height: 6 };
for (const [name, theme, oled] of [['light', null, false], ['dark', 'dark', false], ['oled', 'dark', true], ['midnight', 'midnight', false]]) {
  await p.evaluate(([t, o]) => {
    const r = document.documentElement;
    r.removeAttribute('data-theme'); r.classList.remove('oled');
    if (t) r.setAttribute('data-theme', t);
    if (o) r.classList.add('oled');
  }, [theme, oled]);
  await p.waitForTimeout(220);
  const want = await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--card').trim());
  const hex = want.replace('#', '');
  assert.ok(/^[0-9a-fA-F]{6}$/.test(hex), name + ': the theme has no plain --card colour (' + want + ')');
  await p.screenshot({ path: '/tmp/w4-3502-' + name + '.png', clip: patch });
  const im = decodePNG('/tmp/w4-3502-' + name + '.png');
  const px = im.at(3, 3);
  const exp = [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
  const d = Math.abs(px[0] - exp[0]) + Math.abs(px[1] - exp[1]) + Math.abs(px[2] - exp[2]);
  assert.ok(d <= 24, name + ': the footer bar paints rgb(' + px.join(',') + ') but the card colour is ' + want);
}
await p.evaluate(() => { const r = document.documentElement; r.removeAttribute('data-theme'); r.classList.remove('oled'); });
await p.waitForTimeout(200);

// And it still closes the sheet from there.
const pt = await p.evaluate(() => { const b = document.getElementById('scHelpClose').getBoundingClientRect(); return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) }; });
await p.mouse.click(pt.x, pt.y);
await p.waitForTimeout(350);
assert.equal(await p.evaluate(() => { const ov = document.getElementById('scHelpOverlay'); return !ov || ov.hidden; }), true, 'tapping Close no longer closes the sheet');

assert.deepEqual(errors, []);
console.log('PASS: the sheet\'s Close sits in a footer bar the width of the card with the card\'s glass behind it, so the row behind it no longer shows beside the pill, and the button still closes the sheet.');
});
