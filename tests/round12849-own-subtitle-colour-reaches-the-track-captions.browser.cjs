// Round 12849: the colour a person picks in "Own subtitle look" reaches the captions the browser draws from a file.
//
// The row offers four text colours and three backings for a person's own subtitle line, and it shows a live sample. The
// backing reaches both surfaces (round 9431 merged the two stores; rounds 9245/9247/9250 carried contrast, reading and
// size into video::cue). The colour did not: it was written to a property only the app's own overlay reads, so with a
// file loaded into the library row - whose cues the browser draws from a real <track> - picking Yellow turned the sample
// yellow and left the captions white. Measured on the tree before this round: white text pixels 374, yellow 0, with the
// Yellow chip pressed.
//
// This measures the painted cue, not a rule: it screenshots the video and counts pixels of each colour, because
// getComputedStyle(video, '::cue') does not resolve class-scoped cue rules (round 9181 measured that and left the painted
// cue unmeasured). The three choices are checked against each other, so a rule that paints one colour for every choice
// fails as loudly as a missing rule.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

function decodePNG(buf) {
  assert.equal(buf.subarray(0, 8).toString('binary'), '\x89PNG\r\n\x1a\n', 'the screenshot is a PNG');
  let off = 8, w = 0, h = 0, depth = 0, ctype = 0, inter = 0;
  const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off), type = buf.toString('ascii', off + 4, off + 8);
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
  const stride = w * ch, out = Buffer.alloc(h * stride);
  let q = 0;
  for (let y = 0; y < h; y++) {
    const f = raw[q++], line = raw.subarray(q, q + stride); q += stride;
    const cur = out.subarray(y * stride, (y + 1) * stride);
    const prev = y ? out.subarray((y - 1) * stride, y * stride) : null;
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? cur[x - ch] : 0, b = prev ? prev[x] : 0, c = prev && x >= ch ? prev[x - ch] : 0, v = line[x];
      let r;
      if (f === 0) r = v; else if (f === 1) r = v + a; else if (f === 2) r = v + b;
      else if (f === 3) r = v + ((a + b) >> 1);
      else if (f === 4) { const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); }
      else throw new Error('filter ' + f);
      cur[x] = r & 255;
    }
  }
  return { w, h, ch, px: out };
}

const COLS = { w: '#ffffff', y: '#ffe600', c: '#4dfbff', g: '#6dff6d' };
function countColour(png, hex, tol) {
  const R = parseInt(hex.slice(1, 3), 16), G = parseInt(hex.slice(3, 5), 16), B = parseInt(hex.slice(5, 7), 16);
  let n = 0;
  for (let i = 0; i < png.px.length; i += png.ch) {
    if (Math.abs(png.px[i] - R) <= tol && Math.abs(png.px[i + 1] - G) <= tol && Math.abs(png.px[i + 2] - B) <= tol) n++;
  }
  return n;
}

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles({
    name: 'round9248-black-thirty-seconds.mp4', mimeType: 'video/mp4',
    buffer: fs.readFileSync(path.join(__dirname, 'round9248-black-thirty-seconds.mp4')),
  });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  await p.locator('#lpSubFile').setInputFiles(path.join(__dirname, 'round9152-three-lines.vtt'));
  await p.waitForTimeout(900);
  // a black frame and no native controls, so the only bright pixels in the box are the cue
  await p.evaluate(() => { lpVideo.controls = false; lpVideo.currentTime = 1.0; lpVideo.pause(); });
  await p.waitForTimeout(700);
  const active = await p.evaluate(() => {
    const t = lpVideo.textTracks[0];
    return { mode: t && t.mode, cues: t && t.cues && t.cues.length, active: t && t.activeCues && t.activeCues.length };
  });
  assert.equal(active.mode, 'showing', 'the picked file is drawn by the browser (' + JSON.stringify(active) + ')');
  assert.ok(active.active > 0, 'and a cue is on screen at 1 s (' + JSON.stringify(active) + ')');

  const pick = async (v) => {
    const got = await p.evaluate((val) => {
      const b = document.querySelector('#subLookCol503 .chip[data-v="' + val + '"]');
      if (!b) return 'no chip';
      b.click();
      return getComputedStyle(document.documentElement).getPropertyValue('--vp-subcol').trim();
    }, v);
    assert.equal(got.toLowerCase(), COLS[v], 'the ' + v + ' chip sets the colour property the own line reads (' + got + ')');
    await p.waitForTimeout(600);
  };
  const painted = async () => {
    const r = await p.evaluate(() => { const b = lpVideo.getBoundingClientRect(); return { x: b.x + window.scrollX, y: b.y + window.scrollY, width: b.width, height: b.height }; });
    const png = decodePNG(await p.screenshot({ fullPage: true, clip: r }));
    const out = {};
    for (const k of Object.keys(COLS)) out[k] = countColour(png, COLS[k], k === 'w' ? 24 : 60);
    return out;
  };
  const ownLine = () => p.evaluate(() => getComputedStyle(document.getElementById('subOv314')).color);

  // The default first, because a rule that reaches every cue could change the captions of someone who never opened this
  // row: nothing is stored yet, and the cue is white.
  const stored = await p.evaluate(() => localStorage.getItem('vp-sublook.v1'));
  assert.equal(stored, null, 'no colour has been chosen yet (' + stored + ')');
  const untouched = await painted();
  assert.ok(untouched.w > 250, 'a cue nobody restyled is painted white (' + JSON.stringify(untouched) + ')');
  assert.ok(untouched.y < 40 && untouched.c < 40 && untouched.g < 40, 'and no colour reaches it (' + JSON.stringify(untouched) + ')');

  await pick('y');
  const yellow = await painted();
  assert.ok(yellow.y > 150, 'with Yellow picked the browser paints the cue yellow (' + JSON.stringify(yellow) + ')');
  assert.ok(yellow.w < 200, 'and the white text is gone (' + JSON.stringify(yellow) + ')');
  assert.equal((await ownLine()).replace(/\s+/g, ''), 'rgb(255,230,0)', 'the app\'s own line takes the same colour, so the two surfaces cannot disagree');

  await pick('c');
  const cyan = await painted();
  assert.ok(cyan.c > 150, 'with Cyan picked the cue is painted cyan (' + JSON.stringify(cyan) + ')');
  assert.ok(cyan.y < 40, 'and the yellow is gone (' + JSON.stringify(cyan) + ')');

  await pick('w');
  const white = await painted();
  assert.ok(white.w > 250, 'and picking White again puts the white text back (' + JSON.stringify(white) + ')');
  assert.ok(white.y < 40 && white.c < 40, 'with neither colour left on it (' + JSON.stringify(white) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS untouched=' + JSON.stringify(untouched) + ' yellow=' + JSON.stringify(yellow) + ' cyan=' + JSON.stringify(cyan) + ' white=' + JSON.stringify(white));
}).catch((e) => { console.error(e); process.exitCode = 1; });
