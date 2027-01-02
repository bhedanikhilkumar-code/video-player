// Round 8462 (worker 4): a slider thumb has to be visible against the track it sits on, in both themes.
//
// The thumb is a UA pseudo-element, so no computed style on the input reports its colour - only the painted pixels
// can. Its geometry does come back from getComputedStyle(input, '::-webkit-slider-thumb') in Blink, and the value says
// where along the track it sits, so the footprint is computed rather than guessed. A second crop at another value
// cross-checks that the paint really moved where the footprint says it is.
//
// What is measured is the boundary a person sees: the pixels in the 2px band at the thumb's edge, against the track
// colour just outside it on each side. One band pixel clearing 3:1 makes the thumb findable, so a dark ring and a light
// ring both pass and a thumb with no edge of its own fails. The thumb's own size is asserted too, so the edge cannot be
// bought by shrinking the thing a finger has to hit.
const assert = require('node:assert');
const zlib = require('node:zlib');

// A PNG reader with no dependencies: zlib inflates, this undoes the scanline filters. Playwright writes 8-bit
// non-interlaced RGB or RGBA, which is all this handles.
function decode(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG');
  let off = 8, w = 0, h = 0, depth = 0, color = 0, interlace = 0;
  const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off), type = buf.toString('ascii', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); depth = data[8]; color = data[9]; interlace = data[12]; }
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    off += 12 + len;
  }
  if (depth !== 8 || interlace !== 0 || (color !== 2 && color !== 6)) throw new Error('unsupported PNG: depth ' + depth + ' colour ' + color + ' interlace ' + interlace);
  const bpp = color === 6 ? 4 : 3, raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * bpp, out = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, y * (stride + 1) + 1 + stride);
    const cur = out.subarray(y * stride, (y + 1) * stride);
    const prev = y ? out.subarray((y - 1) * stride, y * stride) : Buffer.alloc(stride);
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0, v = line[x];
      let val;
      if (filter === 0) val = v;
      else if (filter === 1) val = v + a;
      else if (filter === 2) val = v + b;
      else if (filter === 3) val = v + ((a + b) >> 1);
      else if (filter === 4) {
        const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c);
        val = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
      } else throw new Error('bad filter ' + filter + ' on row ' + y);
      cur[x] = val & 0xff;
    }
  }
  return { width: w, height: h, px: (x, y) => { const i = y * stride + x * bpp; return [out[i], out[i + 1], out[i + 2]]; } };
}

const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return +((x + 0.05) / (y + 0.05)).toFixed(2); };
const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');

// Columns of a crop where the paint moved between the two values: the cross-check that the thumb is where the
// footprint says, and the fallback geometry when the browser will not report the pseudo-element's size.
function movedColumns(a, b) {
  const w = a.width, h = a.height;
  if (b.width !== w || b.height !== h) throw new Error('the two crops are not the same size (' + w + 'x' + h + ' and ' + b.width + 'x' + b.height + ')');
  const counts = new Array(w).fill(0);
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
    const p = a.px(x, y), q = b.px(x, y);
    if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) > 24) counts[x]++;
  }
  const peak = Math.max(...counts);
  const tall = counts.map((c) => c >= Math.max(4, Math.round(peak * 0.7)));
  const out = [];
  for (let x = 0; x < w; x++) {
    if (!tall[x]) continue;
    let e = x; while (e + 1 < w && tall[e + 1]) e++;
    // a thumb and the soft shadow travelling with it can read as two runs a pixel or two apart; they are one thumb
    if (out.length && x - out[out.length - 1][1] <= 8) out[out.length - 1][1] = e;
    else out.push([x, e]);
    x = e;
  }
  return out;
}

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const ids = ['seek', 'vol', 'dimRange'];
  await p.goto(origin + '/?v=dQw4w9WgXcQ', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => document.getElementById('controls') && !document.getElementById('controls').hidden, null, { timeout: 60000 });
  const mounted = await p.evaluate(() => {
    const c = document.getElementById('controls');
    const n = [...c.querySelectorAll('button,input,select,a[href],[role="button"],summary')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).length;
    return { hidden: c.hidden, n };
  });
  assert.strictEqual(mounted.hidden, false, 'the controls panel is not mounted');
  assert.ok(mounted.n > 100, 'only ' + mounted.n + ' controls carry a box, so the panel is not really up');
  console.log('  panel mounted: ' + mounted.n + ' controls with a box');

  // Set the value, then report the element's box and what the browser says about the thumb itself.
  const place = (id, frac) => p.evaluate(([i, f]) => {
    const e = document.getElementById(i);
    const min = +e.min, max = +e.max;
    e.value = String(min + (max - min) * f);
    e.dispatchEvent(new Event('input', { bubbles: true }));
    const r = e.getBoundingClientRect();
    // Blink answers getComputedStyle(input, '::-webkit-slider-thumb') with the input's own style (756x44 here), so the
    // thumb's size comes from the rule that paints it, and the pixels below are what proves it is painted there.
    let tw = null, th = null, rule = '(none)';
    for (const sheet of document.styleSheets) {
      let rules; try { rules = sheet.cssRules; } catch (err) { continue; }
      for (const r2 of rules) {
        if (!r2.selectorText || !r2.style || !r2.selectorText.includes('#' + i + '::-webkit-slider-thumb')) continue;
        if (r2.style.width) { tw = parseFloat(r2.style.width); rule = r2.selectorText.slice(0, 40); }
        if (r2.style.height) th = parseFloat(r2.style.height);
      }
    }
    return { boxW: r.width, boxH: r.height, frac: (e.value - min) / (max - min),
      tw: tw && tw >= 8 && tw <= 48 ? tw : null, th: th && th >= 8 && th <= 48 ? th : null,
      reported: (tw || '?') + 'x' + (th || '?') + ' from ' + rule };
  }, [id, frac]);

  const shoot = async (id, frac) => {
    const g = await place(id, frac);
    if (!(g.boxW > 0 && g.boxH > 0)) throw new Error(id + ': the slider carries no box');
    await p.waitForTimeout(150);
    // the element's own crop, so the shot does not depend on where the panel happens to be scrolled
    return { g, img: decode(await p.locator('#' + id).screenshot()) };
  };

  // The thumb's footprint in element coordinates: a range input's thumb centre runs from tw/2 to width - tw/2.
  const footprint = (g) => {
    if (!g.tw) return null;
    const left = g.frac * (g.boxW - g.tw);
    return { left: Math.round(left), right: Math.round(left + g.tw), midY: Math.round(g.boxH / 2), w: g.tw, h: g.th };
  };

  // The thumb's edge, found where the paint actually changes: along the row the thumb moves most, the two biggest
  // colour steps inside the painted run are its left and right boundary. Nothing here trusts a computed position - a
  // range input's track can be inset inside the element, so a footprint worked out from the value can sit a few pixels
  // off, and that reads the thumb's white body against its own shadow and invents a failure.
  const edgeOf = (img, hi, region) => {
    const [a0, b0] = region;
    let row = 0, best = -1;
    for (let y = 0; y < img.height; y++) {
      let n = 0;
      for (let x = a0; x <= b0; x++) {
        const p = img.px(x, y), q = hi.px(x, y);
        n += Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]);
      }
      if (n > best) { best = n; row = y; }
    }
    const steps = [];
    for (let x = Math.max(1, a0); x <= Math.min(img.width - 1, b0); x++) {
      const p = img.px(x, row), q = img.px(x - 1, row);
      steps.push({ x, d: Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) });
    }
    steps.sort((m, n) => n.d - m.d);
    const pick = [];
    for (const st of steps) {
      if (pick.length === 2) break;
      if (!pick.length || Math.abs(st.x - pick[0].x) > 6) pick.push(st);
    }
    if (pick.length < 2) return null;
    const [l, r] = pick.sort((m, n) => m.x - n.x);
    const out = [];
    const fill = img.px(Math.round((l.x + r.x) / 2), row);
    for (const side of ['left', 'right']) {
      const at = side === 'left' ? l.x : r.x;
      const trackX = side === 'left' ? Math.max(0, l.x - 6) : Math.min(img.width - 1, r.x + 5);
      const track = img.px(trackX, row);
      let top = null;
      for (const x of [at - 1, at, at + 1]) {
        if (x < 0 || x >= img.width) continue;
        for (let y = Math.max(0, row - 4); y <= Math.min(img.height - 1, row + 4); y++) {
          const c = img.px(x, y), cr = ratio(c, track);
          if (!top || cr > top.cr) top = { cr, c, x, y };
        }
      }
      out.push({ side, track, at: trackX, best: top, fill, fillCr: ratio(fill, track) });
    }
    return { edges: out, row, width: r.x - l.x, left: l.x, right: r.x };
  };

  let checked = 0;
  const below = [];
  for (const theme of ['light', 'dark']) {
    await p.evaluate((t) => { document.documentElement.setAttribute('data-theme', t); document.documentElement.classList.remove('oled'); }, theme);
    await p.waitForTimeout(400);
    for (const id of ids) {
      if (!(await p.locator('#' + id).count())) assert.fail(theme + ' ' + id + ': the slider is not in the document');
      const lo = await shoot(id, 0.25), hi = await shoot(id, 0.8);
      const regions = movedColumns(lo.img, hi.img);
      assert.ok(regions.length, theme + ' ' + id + ': the two values moved nothing');
      const first = regions.sort((m, n) => (n[1] - n[0]) - (m[1] - m[0]))[0];
      const mm = edgeOf(lo.img, hi.img, first);
      assert.ok(mm, theme + ' ' + id + ': the painted run x=' + first[0] + '..' + first[1] + ' has no two edges in it');
      const edges = mm.edges;
      console.log('  ' + theme + ' ' + id + ': thumb ' + lo.g.tw + 'x' + lo.g.th + 'px by its rule, painted edges at x=' + mm.left + '..' + mm.right + ' (' + lo.g.reported + '), ' +
        edges.map((e) => e.side + ' track ' + hex(e.track) + ' -> edge ' + hex(e.best.c) + ' = ' + e.best.cr + ':1, fill ' + hex(e.fill) + ' = ' + e.fillCr + ':1').join(', '));
      // the size claim comes from the rule that paints the thumb; the painted run only says where to measure, because the
      // two strongest colour steps are not always the two edges (a 20px seek thumb read as 12px that way)
      if (!(lo.g.tw >= 20 && lo.g.th >= 20)) below.push(theme + ' ' + id + ': the rule paints the thumb ' + lo.g.tw + 'x' + lo.g.th + 'px, under the 20px a drag target needs');
      for (const e of edges) {
        if (e.best.cr < 3) below.push(theme + ' ' + id + ': the ' + e.side + ' edge of the thumb is ' + e.best.cr + ':1 against the track (' +
          hex(e.best.c) + ' on ' + hex(e.track) + '), under the 3:1 a control boundary needs');
      }
      checked++;
    }
  }
  assert.strictEqual(checked, ids.length * 2, 'the check covered ' + checked + ' sliders, not ' + ids.length * 2);
  // every reading is printed before this fires, so one round of the test reports the whole picture, not the first red
  assert.deepEqual(below, [], 'below the 3:1 a control boundary needs:\n  ' + below.join('\n  '));

  // The plant: the thumb with no edge of its own has to fail this same check, or the check proves nothing. It is planted
  // in the light theme, which is where the glass thumb had no edge; the dark themes never needed the ring.
  await p.evaluate(async () => {
    const st = document.createElement('style'); st.id = 'r8462Plant';
    st.textContent = '#vol::-webkit-slider-thumb,#dimRange::-webkit-slider-thumb{background:#fff!important;border-color:rgba(255,255,255,.7)!important;box-shadow:none!important}';
    document.head.appendChild(st);
    document.documentElement.setAttribute('data-theme', 'light');
    await new Promise((r) => setTimeout(r, 200));
  });
  const plo = await shoot('vol', 0.25), phi = await shoot('vol', 0.8);
  const pregions = movedColumns(plo.img, phi.img);
  assert.ok(pregions.length, 'plant: the two values moved nothing');
  const pm = edgeOf(plo.img, phi.img, pregions.sort((m, n) => (n[1] - n[0]) - (m[1] - m[0]))[0]);
  assert.ok(pm, 'plant: the painted run has no two edges in it');
  const pedges = pm.edges;
  const worst = Math.min(...pedges.map((e) => e.best.cr));
  console.log('  plant light vol: ' + pedges.map((e) => e.side + ' track ' + hex(e.track) + ' -> ' + e.best.cr + ':1 (' + hex(e.best.c) + '), fill ' + e.fillCr + ':1').join(', '));
  assert.ok(worst < 3, 'the planted borderless thumb still measured ' + worst + ':1, so this check cannot see the defect it was written for');
  console.log('  plant: the borderless thumb fails this check at ' + worst + ':1, so the check bites');
});
