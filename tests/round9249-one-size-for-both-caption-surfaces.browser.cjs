// Round 9249: the caption size chips give the browser-drawn captions and the app's own bar the same size.
//
// The chips set three sizes, and each surface had its own list: .75 / 1.05 / 1.4 rem for the captions the browser paints
// from a <track>, and 15 / 20 / 26 px for the app's own bar. At a normal window that made the same chip produce a caption
// about a fifth smaller depending on which row the file came through - measured on pixels, the track's text was 7, 9 and
// 12 pixels tall against the own bar's 8, 11 and 14. The three sizes live in one place now (three custom properties) and
// both surfaces read them, which this test holds them to.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');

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
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9249-'));
  const cue = path.join(dir, 'one.vtt');
  fs.writeFileSync(cue, 'WEBVTT\n\n00:00:01.000 --> 00:00:25.000\ncaption line\n');

  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9248-black-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.src && !v.hidden && v.duration > 0; }, null, { timeout: 30000 });
  await p.waitForTimeout(700);

  // the tallest run of bright rows in the lower part of the frame, in the middle columns: the caption's own text
  const textHeight = async (target, label) => {
    await p.waitForTimeout(900);
    const file = path.join(dir, label + '.png');
    await p.locator(target).screenshot({ path: file });
    const { w, h, ch, data } = decodePNG(file);
    const rows = [];
    for (let y = Math.floor(h * 0.75); y < Math.floor(h * 0.96); y++) {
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
    const heights = groups.filter((g) => g.length >= 3).map((g) => g[g.length - 1] - g[0] + 1);
    assert.ok(heights.length, 'the caption text is on screen for ' + label + ' (' + JSON.stringify(rows) + ')');
    return Math.max.apply(null, heights);
  };

  const size = async (want) => {
    for (let i = 0; i < 4; i++) {
      const cls = await p.evaluate(() => document.documentElement.className.match(/lp-cc-\w+/g) || []);
      if (cls.indexOf('lp-cc-' + want) >= 0) return;
      await p.keyboard.press('Insert');
      await p.waitForTimeout(400);
    }
    assert.fail('could not reach caption size ' + want);
  };

  // the app's own bar, through the own-subtitle row
  await p.setInputFiles('#subFile314', cue);
  await p.waitForTimeout(1400);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = 2; v.pause(); });
  const own = {};
  for (const s of ['s', 'm', 'l']) { await size(s); own[s] = await textHeight('#playerDock', 'own-' + s); }

  // the browser's own captions, through the track row
  await p.setInputFiles('#lpSubFile', cue);
  await p.waitForTimeout(1600);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = 2; v.pause(); });
  const track = {};
  for (const s of ['s', 'm', 'l']) { await size(s); track[s] = await textHeight('#lpVideo', 'track-' + s); }

  ['s', 'm', 'l'].forEach((s) => {
    assert.ok(Math.abs(own[s] - track[s]) <= 1, 'the two surfaces agree at size ' + s + ' (' + JSON.stringify({ own, track }) + ')');
  });
  assert.ok(own.s < own.m && own.m < own.l, 'the three sizes are still three sizes (' + JSON.stringify(own) + ')');
  assert.ok(track.s < track.m && track.m < track.l, 'on both surfaces (' + JSON.stringify(track) + ')');

  console.log('PASS own=' + JSON.stringify(own) + ' track=' + JSON.stringify(track));
});
