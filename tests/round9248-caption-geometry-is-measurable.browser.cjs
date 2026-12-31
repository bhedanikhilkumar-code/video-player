// Round 9248: caption geometry is measured on pixels, not cropped and eyeballed.
//
// Round 9247 changed the caption line spacing for "Easier reading" and could only show two crops: the colour-bar fixture
// the caption tests had been using is full of bright rows, so the text could not be separated from the picture. This adds
// a flat near-black thirty second clip and a PNG reader, and reads the caption lines' own rows out of a screenshot of
// the player: two lines of a two-line cue, the distance between them, and the fact that the block grows upward.
//
// The numbers below are the line heights the app asks for - 1.35 x the type size normally, 1.9 x with Easier reading -
// so this guards the geometry the look settings promise, on both the track path and the app's own bar.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');

// The repo's other pixel tests read screenshots the same way: an 8-bit, non-interlaced RGB or RGBA PNG.
function decodePNG(file) {
  const buf = fs.readFileSync(file);
  let off = 8, w = 0, h = 0, ctype = 0, inter = 0;
  const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); ctype = data[9]; inter = data[12]; }
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    off += 12 + len;
  }
  assert.equal(inter, 0, 'screenshot is not interlaced');
  const ch = ctype === 6 ? 4 : ctype === 2 ? 3 : 0;
  assert.ok(ch, 'screenshot is RGB or RGBA, got colour type ' + ctype);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * ch, out = Buffer.alloc(h * stride);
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
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c); }
      cur[x] = v & 255;
    }
  }
  return { w, h, ch, data: out };
}

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9248-'));
  const cue = path.join(dir, 'two-lines.vtt');
  fs.writeFileSync(cue, 'WEBVTT\n\n00:00:01.000 --> 00:00:25.000\nfirst caption line\nsecond caption line\n');

  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9248-black-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.src && !v.hidden && v.duration > 0; }, null, { timeout: 30000 });
  await p.waitForTimeout(700);
  await p.setInputFiles('#subFile314', cue);
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = 2; v.pause(); });

  // The caption lines are the bright rows in the lower part of the frame, in the middle columns.
  const lines = async (label) => {
    await p.waitForTimeout(1200);
    const file = path.join(dir, label + '.png');
    await p.locator('#playerDock').screenshot({ path: file });
    const { w, h, ch, data } = decodePNG(file);
    const rows = [];
    for (let y = Math.floor(h * 0.62); y < h; y++) {
      let bright = 0;
      for (let x = Math.floor(w * 0.25); x < Math.floor(w * 0.75); x++) {
        const i = (y * w + x) * ch;
        if (data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11 > 170) bright++;
      }
      if (bright > 8) rows.push(y);
    }
    const groups = [];
    rows.forEach((y) => {
      const last = groups[groups.length - 1];
      if (last && y - last[last.length - 1] <= 3) last.push(y);
      else groups.push([y]);
    });
    return groups.filter((g) => g.length >= 4).map((g) => ({ from: g[0], to: g[g.length - 1], mid: (g[0] + g[g.length - 1]) / 2 }));
  };

  const gaps = {};
  for (const size of ['s', 'm', 'l']) {
    await p.evaluate((s) => window.__vpSubSizeOwn(s), size);
    const found = await lines('size-' + size);
    const caption = found.slice(-2);
    assert.equal(caption.length, 2, 'two caption lines are drawn at size ' + size + ' (' + JSON.stringify(found) + ')');
    gaps[size] = Math.round(caption[1].mid - caption[0].mid);
  }
  // 1.35 x the type size the size chips set: 15, 20 and 26 px.
  assert.ok(Math.abs(gaps.s - 20) <= 3, 'small keeps a 1.35 line height (' + JSON.stringify(gaps) + ')');
  assert.ok(Math.abs(gaps.m - 27) <= 3, 'middle keeps a 1.35 line height (' + JSON.stringify(gaps) + ')');
  assert.ok(Math.abs(gaps.l - 35) <= 3, 'large keeps a 1.35 line height (' + JSON.stringify(gaps) + ')');

  await p.evaluate(() => { window.__vpSubSizeOwn('m'); document.documentElement.classList.add('easy-read'); });
  const loose = await lines('easyread-m');
  const looseCaption = loose.slice(-2);
  assert.equal(looseCaption.length, 2, 'two lines are still drawn with Easier reading (' + JSON.stringify(loose) + ')');
  const looseGap = Math.round(looseCaption[1].mid - looseCaption[0].mid);
  assert.ok(Math.abs(looseGap - 38) <= 4, 'Easier reading gives 1.9 x the type size (' + looseGap + ')');
  assert.ok(looseGap >= gaps.m + 8, 'which is clearly looser than the same size without it (' + JSON.stringify([gaps.m, looseGap]) + ')');

  // the block grows upward: the lower line stays put, the upper one moves up
  const normal = await lines('size-m');
  assert.ok(Math.abs(normal[normal.length - 1].mid - looseCaption[1].mid) <= 3, 'the lower caption line does not move when the spacing grows (' + JSON.stringify([normal, looseCaption]) + ')');

  console.log('PASS gaps=' + JSON.stringify(gaps) + ' easyread=' + looseGap + ' normalLast=' + Math.round(normal[normal.length - 1].mid) + ' easyLast=' + Math.round(looseCaption[1].mid));
});
