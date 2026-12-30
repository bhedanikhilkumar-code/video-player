// Round 12940: the own-subtitle colour chips show the colour they set.
//
// Measured on the Subtitles panel at 360 px before this round: the colour row held no yellow, cyan or green pixel at all, so
// a person picked a caption colour by reading its name and saw the colour only in the sample underneath - and in a
// language they do not read, the row said nothing at all.
//
// This counts painted pixels of each colour inside the chip row, so it measures what a person sees rather than a rule: the
// three colours the row could not show must now appear, each chip must still carry its name as text, no chip may clip its
// label, the same must hold in Hindi (wider glyphs are where a dot crowds a label), and the dots must grow with Bigger
// text - they are sized in em, and the first attempt with rem measured 44/44/44 before and after.
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const test = require('./round538-harness.cjs');

function decodePNG(buf) {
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
function countColour(png, hex, tol) {
  const R = parseInt(hex.slice(1, 3), 16), G = parseInt(hex.slice(3, 5), 16), B = parseInt(hex.slice(5, 7), 16);
  let n = 0;
  for (let i = 0; i < png.px.length; i += png.ch) {
    if (Math.abs(png.px[i] - R) <= tol && Math.abs(png.px[i + 1] - G) <= tol && Math.abs(png.px[i + 2] - B) <= tol) n++;
  }
  return n;
}

const COLS = { y: '#ffe600', c: '#4dfbff', g: '#6dff6d' };

test(async ({ p, boot }) => {
  await p.route('https://vp-downloader.onrender.com/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  await p.setViewportSize({ width: 360, height: 740 });
  await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })));
  await boot();
  await p.evaluate(() => { let n = document.getElementById('subsH3'); while (n && n !== document.body) { if (n.tagName === 'DETAILS') n.open = true; if (n.removeAttribute) n.removeAttribute('hidden'); n = n.parentElement; } });
  await p.waitForTimeout(500);

  const rowShot = async () => {
    const box = await p.evaluate(() => { const el = document.getElementById('subLookCol503'); const r = el.getBoundingClientRect(); return { x: Math.round(r.x + window.scrollX), y: Math.round(r.y + window.scrollY), width: Math.round(r.width), height: Math.round(r.height) }; });
    const png = decodePNG(await p.screenshot({ fullPage: true, clip: box }));
    const out = { box: box };
    for (const k of Object.keys(COLS)) out[k] = countColour(png, COLS[k], 30);
    return out;
  };

  const names = await p.evaluate(() => Array.from(document.querySelectorAll('#subLookCol503 .chip')).map((c) => c.textContent.trim()));
  assert.deepEqual(names, ['White', 'Yellow', 'Cyan', 'Green'], 'the four colour chips are still named in words: ' + JSON.stringify(names));

  const plain = await rowShot();
  for (const k of Object.keys(COLS)) {
    assert.ok(plain[k] > 20, 'the ' + k + ' chip shows its own colour in the row: ' + JSON.stringify(plain));
  }

  const clipped = await p.evaluate(() => Array.from(document.querySelectorAll('#subLookCol503 .chip')).filter((c) => c.scrollWidth - c.clientWidth > 1).map((c) => c.textContent.trim() + ' ' + (c.scrollWidth - c.clientWidth)));
  assert.deepEqual(clipped, [], 'no chip clips its label now that the dot is there: ' + JSON.stringify(clipped));

  // the dots belong to the chips, not to the selection: choosing one colour leaves the other three on screen
  await p.evaluate(() => { const b = document.querySelector('#subLookCol503 .chip[data-v="g"]'); if (b) b.click(); });
  await p.waitForTimeout(400);
  const chosen = await rowShot();
  for (const k of Object.keys(COLS)) {
    assert.ok(chosen[k] > 20, 'choosing Green leaves every chip\'s colour in the row: ' + JSON.stringify(chosen));
  }

  // the same row in Hindi, through the app's own language button: wider glyphs are where a dot crowds a label, and this is
  // the reading that matters for a Hindi reader rather than for an English one
  const before = await p.evaluate(() => document.getElementById('subLookCol503').textContent);
  await p.evaluate(() => document.getElementById('langBtn').click());
  await p.waitForFunction((b) => document.getElementById('subLookCol503').textContent !== b, before, { timeout: 45000 });
  await p.waitForTimeout(200);
  const hiNames = await p.evaluate(() => Array.from(document.querySelectorAll('#subLookCol503 .chip')).map((c) => c.textContent.trim()));
  assert.equal(hiNames.some((t) => /[\u0900-\u097F]/.test(t)), true, 'the row is in Hindi now: ' + JSON.stringify(hiNames));
  const hi = await rowShot();
  for (const k of Object.keys(COLS)) {
    assert.ok(hi[k] > 20, 'the ' + k + ' dot is still there in Hindi: ' + JSON.stringify(hi));
  }
  const hiClipped = await p.evaluate(() => Array.from(document.querySelectorAll('#subLookCol503 .chip')).filter((c) => c.scrollWidth - c.clientWidth > 1).map((c) => c.textContent.trim()));
  assert.deepEqual(hiClipped, [], 'no chip clips its Hindi label with the dot beside it: ' + JSON.stringify(hiClipped));

  // sized in em, so Bigger text grows the dot rather than leaving it behind
  await p.evaluate(() => document.documentElement.classList.add('big-text'));
  await p.waitForTimeout(400);
  const big = await rowShot();
  assert.ok(big.g > chosen.g, 'Bigger text grows the dot with the text: ' + JSON.stringify({ plain: chosen.g, big: big.g }));
  await p.evaluate(() => document.documentElement.classList.remove('big-text'));

  console.log('PASS hi=' + JSON.stringify(hi) + ' plain=' + JSON.stringify(plain) + ' chosen=' + JSON.stringify(chosen) + ' big=' + JSON.stringify(big));
}).catch((e) => { console.error(e); process.exitCode = 1; });
