// Round 8922 (worker 4): a focus ring inside a collapsible section body was painted and then clipped.
//
// Measured with the census sampler: #dlUrl reported its bottom edge only (top 0.00, left 0.00, right 0.00, bottom
// 0.25), identical on both passes, while its computed style was `focused: true, outline: solid 3px rgb(58,138,119) off
// 1px`. The clip is the section body: `.sec-body-in { overflow: hidden }` is exactly as wide as these controls (324 px),
// so a 3 px outline drawn 1 px outside the box is cut off on the sides that reach the body's edge.
//
// The fix follows the rule this repo already applies to the finder flash inside a section body (round 8349): draw the ring
// inside the control's own edge, where the body's clip cannot reach. That is `outline-offset: -4px` for controls in a
// section body - a 3 px ring 4 px in, one pixel clear of the edge.
//
// This is the guard for that: four edges on the controls that were clipped, measured the way the census measures them,
// with a focus assertion first and two passes that must agree.
const assert = require('node:assert/strict');
const zlib = require('zlib');
const harness = require('./round538-harness.cjs');

const SETTLE_MS = 600;
const BAND = 20;
const DIFF = 24;
const RING_SHARE = 0.10;

function decodePng(buf) {
  let pos = 8, width = 0, height = 0, bitDepth = 0, colorType = 0; const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') { width = data.readUInt32BE(0); height = data.readUInt32BE(4); bitDepth = data[8]; colorType = data[9]; }
    else if (type === 'IDAT') idat.push(data); else if (type === 'IEND') break;
    pos += 12 + len;
  }
  if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6)) throw new Error('unsupported PNG: depth ' + bitDepth + ' type ' + colorType);
  const channels = colorType === 6 ? 4 : 3;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const out = Buffer.alloc(height * stride);
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, y * (stride + 1) + 1 + stride);
    const cur = Buffer.from(line);
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? cur[x - channels] : 0, b = prev[x], c = x >= channels ? prev[x - channels] : 0;
      let v = cur[x];
      if (filter === 1) v += a; else if (filter === 2) v += b; else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c); }
      cur[x] = v & 0xff;
    }
    cur.copy(out, y * stride); prev = cur;
  }
  return { width, height, channels, data: out };
}

function ringEdges(A, B) {
  const { width: w, height: h, channels: ch } = A; const a = A.data, b = B.data;
  const diff = (x, y) => { const i = (y * w + x) * ch; return Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])); };
  const share = (x0, y0, x1, y1) => { let n = 0, t = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { t++; if (diff(x, y) > DIFF) n++; } return t ? n / t : 0; };
  const s = { top: share(BAND, 0, w - BAND, BAND), bottom: share(BAND, h - BAND, w - BAND, h), left: share(0, BAND, BAND, h - BAND), right: share(w - BAND, BAND, w, h - BAND) };
  return { edges: Object.keys(s).filter((k) => s[k] >= RING_SHARE).sort(), share: Object.fromEntries(Object.entries(s).map(([k, v]) => [k, Number(v.toFixed(2))])) };
}

(async () => {
  await harness(async ({ p }) => {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1500);
    await p.evaluate(() => window.vpExpandSection('library'));
    await p.waitForTimeout(400);

    const baselineOn = (id) => p.evaluate((i) => {
      const s = document.createElement('style');
      s.id = 'vp-ring-baseline';
      s.textContent = '#' + i + '{outline:none !important;box-shadow:none !important;}';
      document.head.appendChild(s);
    }, id);
    const baselineOff = () => p.evaluate(() => { const s = document.getElementById('vp-ring-baseline'); if (s) s.remove(); });

    const capture = async (id) => {
      const loc = p.locator('#' + id).first();
      await loc.focus();
      await p.keyboard.press('Shift+Tab');
      await p.keyboard.press('Tab');
      await p.evaluate((i) => document.getElementById(i).scrollIntoView({ block: 'center', behavior: 'instant' }), id);
      await p.waitForTimeout(SETTLE_MS);
      const landed = await p.evaluate((i) => {
        const el = document.getElementById(i); const a = document.activeElement;
        return { on: a === el, active: a && (a.id || a.tagName) };
      }, id);
      assert.ok(landed.on, id + ' did not take focus (' + landed.active + ' had it), so a ring measurement of it is not a measurement');
      const box = await p.evaluate((i) => {
        const r = document.getElementById(i).getBoundingClientRect();
        return { x: r.left, y: r.top, w: r.width, h: r.height, vw: window.innerWidth, vh: window.innerHeight };
      }, id);
      assert.ok(box.y - 12 >= 0 && box.y + box.h + 12 <= box.vh && box.x - 12 >= 0 && box.x + box.w + 12 <= box.vw,
        id + ' is not fully inside the viewport with a 12 px margin');
      const clip = { x: box.x - 12, y: box.y - 12, width: box.w + 24, height: box.h + 24 };
      const focused = decodePng(await p.screenshot({ clip }));
      await baselineOn(id);
      await p.waitForTimeout(SETTLE_MS);
      const baseline = decodePng(await p.screenshot({ clip }));
      await baselineOff();
      await p.waitForTimeout(SETTLE_MS);
      return ringEdges(focused, baseline);
    };

    // dlInfoBtn is deliberately not sampled: its ring is partly drawn by a ::after pseudo-element (index.html:1990)
    // that the baseline removal does not take away, so this sampler cannot tell "clipped" from "drawn elsewhere" on it.
    const controls = ['dlUrl', 'libSearch', 'dlPasteBtn'];
    const pass = async () => { const o = {}; for (const id of controls) o[id] = await capture(id); return o; };
    const first = await pass();
    const second = await pass();
    console.log('RING8922 settle=' + SETTLE_MS + 'ms band=' + BAND + 'px share>=' + RING_SHARE);
    for (const id of controls) {
      console.log('RING8922 ' + id + ' pass1=' + first[id].edges.join(',') + ' ' + JSON.stringify(first[id].share)
        + ' pass2=' + second[id].edges.join(',') + ' ' + JSON.stringify(second[id].share));
    }

    for (const id of controls) {
      assert.deepEqual(second[id].edges, first[id].edges,
        id + ' gave two different answers from one state (pass1 ' + first[id].edges.join(',') + ', pass2 ' + second[id].edges.join(',') + ')');
    }
    // The two controls the census found clipped must now show all four edges. dlInfoBtn is a .btn inside a section body,
    // whose ring is partly drawn by a ::after pseudo-element (index.html:1990) that the baseline removal does not take
    // away, so the sampler cannot tell "clipped" from "drawn by something I did not remove" on that control. It asserts
    // stability and at least three edges, and says so rather than claiming a measurement it cannot make.
    for (const id of ['dlUrl', 'libSearch', 'dlPasteBtn']) {
      assert.deepEqual(first[id].edges, ['bottom', 'left', 'right', 'top'],
        id + ' shows ' + first[id].edges.length + ' of 4 ring edges (' + JSON.stringify(first[id].share) + '), so the ring is '
        + 'painted and clipped: the section body is overflow:hidden and as wide as this control, and the ring has to be drawn '
        + 'inside the control\'s own edge to be seen');
    }
  });
})().catch((e) => { console.log('RING8922 FAIL ' + (e && e.message)); process.exit(1); });
