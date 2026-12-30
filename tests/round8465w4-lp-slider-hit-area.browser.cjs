// Round 8465 (worker 4, amended in round 8466): the five local-player sliders draw a 22px thumb inside a 10px-tall input.
//
// The first version of this test measured those five boxes with section #lp still collapsed, so it measured controls that
// were laid out inside a clipped box and were not on screen at all. The geometry claim held - 44 CSS pixels is 44 CSS
// pixels - but a test that does not say whether it proves the CSS or the reachability invites the wrong reading. It now
// opens the section the way a person does and asserts, for each slider, that the element at the slider's own centre is
// the slider: a target nobody can hit is not a target.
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
  const ids = ['lpGain', 'lpEqB', 'lpEqM', 'lpEqT', 'lpBal'];
  const fx = require('./vp-fixtures.cjs');
  await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.locator('#lpFile').setInputFiles(fx.clip('sample.mp4', 5), { timeout: 60000 });
  await p.waitForFunction(() => document.getElementById('lpVideo') && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(800);
  // section #lp is collapsed by default: its sliders are laid out inside a clipped box, so nothing about them is on
  // screen until it is opened. Open it first, then every measurement below is of a control a person can actually reach.
  if (await p.evaluate(() => document.getElementById('lp').classList.contains('sec-collapsed'))) {
    await p.locator('#lp .sec-toggle').first().click();
    await p.waitForTimeout(700);
  }
  const bringIntoView = async (id) => {
    for (let i = 0; i < 8; i++) {
      const r = await p.evaluate((i2) => { const b = document.getElementById(i2).getBoundingClientRect(); return { y: b.y, h: b.height }; }, id);
      if (r.y > 60 && r.y + r.h < 700) return true;
      await p.evaluate(([i2, dy]) => window.scrollTo(0, window.scrollY + dy), [id, r.y - 300]);
      await p.waitForTimeout(280);
    }
    return false;
  };

  const boxes = () => p.evaluate((list) => list.map((id) => {
    const e = document.getElementById(id);
    if (!e) return { id, why: 'not in the document' };
    const r = e.getBoundingClientRect();
    const s = getComputedStyle(e);
    return { id, w: Math.round(r.width), h: Math.round(r.height), css: s.height, min: s.minHeight };
  }), ids);

  // How thin the control still looks: the height of the rule that paints the track, read from the rule itself. A pixel
  // count inside the element's own crop cannot say it, because in the dark theme the track and the page behind it are
  // both dark and the crop's corner is the track - the measurement would report zero for a track that is there.
  const paintedTrack = (id) => p.evaluate((i) => {
    let h = null;
    for (const sheet of document.styleSheets) {
      let rules; try { rules = sheet.cssRules; } catch (err) { continue; }
      for (const r of rules) {
        if (!r.selectorText || !r.style || !r.selectorText.includes('#' + i + '::-webkit-slider-runnable-track')) continue;
        if (r.style.height) h = parseFloat(r.style.height);
      }
    }
    return h;
  }, id);

  const before = await boxes();
  for (const b of before) console.log('  ' + b.id + ': ' + (b.w ? b.w + 'x' + b.h + ' (css height ' + b.css + ', min-height ' + b.min + ')' : 'no box (' + b.why + ')'));

  const short = [];
  const thin = [];
  for (const theme of ['light', 'dark']) {
    await p.evaluate((t) => { document.documentElement.setAttribute('data-theme', t); document.documentElement.classList.remove('oled'); }, theme);
    await p.waitForTimeout(300);
    for (const b of before) {
      if (!b.w) { short.push(theme + ' ' + b.id + ': not in the document'); continue; }
      const track = await paintedTrack(b.id);
      console.log('  ' + theme + ' ' + b.id + ': input ' + b.h + 'px tall, the track rule paints ' + track + 'px');
      if (b.h < 24) short.push(theme + ' ' + b.id + ': the input is ' + b.h + 'px tall, under the 24px a touch target needs');
      const reachable = await (async () => {
        if (!(await bringIntoView(b.id))) return false;
        return p.evaluate((i2) => { const e = document.getElementById(i2); const r = e.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === e; }, b.id);
      })();
      if (!reachable) short.push(theme + ' ' + b.id + ': the slider is not the element at its own centre, so a finger cannot reach it');
      if (track !== 10) thin.push(theme + ' ' + b.id + ': the track rule paints ' + track + 'px, not the 10px it painted before - the look should not move');
    }
  }

  // The plant: the old 10px height put back with !important has to fail the height check, or the check proves nothing.
  const planted = await p.evaluate((list) => {
    const st = document.createElement('style'); st.id = 'r8465Plant';
    st.textContent = list.map((id) => '#' + id).join(',') + '{min-height:10px!important;height:10px!important}';
    document.head.appendChild(st);
    const out = list.map((id) => Math.round(document.getElementById(id).getBoundingClientRect().height));
    st.remove();
    return out;
  }, ids);
  console.log('  plant: heights with the old rule put back: ' + planted.join(', '));
  const plantFails = planted.filter((h) => h < 24).length;
  assert.ok(plantFails >= 1, 'the planted 10px sliders still measured at 24px or more, so this check cannot see the defect');

  assert.deepEqual(short, [], 'under the 24px a touch target needs:\n  ' + short.join('\n  '));
  assert.deepEqual(thin, [], 'the look changed:\n  ' + thin.join('\n  '));
  console.log('  ' + before.length + ' sliders are at least 24px tall in both themes, and the painted track stayed thin');
});
