// Round 8470 (worker 4): the glass sliders paint no track at all in forced-colors mode.
//
// Windows high contrast (and any forced-colors user) forces every background colour to Canvas and drops box-shadows. The
// seven glass sliders - #vol, #dimRange and the local player's five - paint their track as `background: var(--sl-fill,
// var(--soft))` plus an inset shadow (index.html, #r157-glass-sliders), so in that mode the track becomes the page's own
// colour and disappears. Measured on #lpGain with forced-colors emulated: the row through the track is white from the
// left edge to the right, and the only thing left of the control is the thumb's 1px border, a small circle floating with
// nothing showing what it moves along. The app already answers this for two other bars - round 3447 gave #lpSeekBar a
// CanvasText edge and #volHud's level bar a Highlight fill - and never gave it to the sliders.
//
// What is measured is the paint, because no computed style says whether a background survived forced colors: the top and
// bottom edge rows of the 10px track band have to carry colour across their span. The plant takes the edge away again and
// the same rows have to go back to nothing, so the check is shown able to see the defect it was written for.
const assert = require('node:assert');
const zlib = require('node:zlib');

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
const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
const differs = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) > 24;

// The share of the track's own span that carries paint on one row of the crop.
function covered(img, y, x0, x1, bg) {
  let n = 0, tot = 0;
  for (let x = x0; x <= x1; x++) { tot++; if (differs(img.px(x, y), bg)) n++; }
  return tot ? n / tot : 0;
}

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const client = await p.context().newCDPSession(p);
  const forced = async (on) => {
    await client.send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: on ? 'active' : 'none' }] });
    await p.waitForTimeout(350);
  };
  const bring = async (id) => {
    for (let i = 0; i < 8; i++) {
      const r = await p.evaluate((i2) => { const b = document.getElementById(i2).getBoundingClientRect(); return { y: b.y, h: b.height }; }, id);
      if (r.y > 80 && r.y + r.h < 640) return true;
      await p.evaluate(([i2, dy]) => window.scrollTo(0, window.scrollY + dy), [id, r.y - 300]);
      await p.waitForTimeout(280);
    }
    return false;
  };
  // The crop, the background colour taken from just above the control, and the share of the track band's top and bottom
  // edge rows that carries paint.
  const read = async (id) => {
    if (!(await bring(id))) return { id, why: 'could not be walked into the viewport' };
    const info = await p.evaluate((i2) => { const b = document.getElementById(i2).getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; }, id);
    const pad = 20, x0 = Math.max(0, info.x - pad), y0 = Math.max(0, info.y - pad);
    const shot = await p.screenshot({ clip: { x: x0, y: y0, width: Math.min(1280 - x0, info.w + pad * 2), height: Math.min(720 - y0, info.h + pad * 2) } });
    const img = decode(shot);
    const bx = info.x - x0, by = info.y - y0;
    const bg = img.px(Math.max(0, bx - 8), Math.max(0, by - 8));
    const trackTop = Math.round(by + (info.h - 10) / 2);
    const top = covered(img, trackTop, Math.round(bx) + 4, Math.round(bx + info.w) - 4, bg);
    const bottom = covered(img, trackTop + 9, Math.round(bx) + 4, Math.round(bx + info.w) - 4, bg);
    const mid = covered(img, trackTop + 4, Math.round(bx) + 4, Math.round(bx + info.w) - 4, bg);
    return { id, bg: hex(bg), top, bottom, mid, shot };
  };

  // The panel's own two sliders live behind a mounted video, so they get their own page.
  await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  const fx = require('./vp-fixtures.cjs');
  await p.locator('#lpFile').setInputFiles(fx.clip('sample.mp4', 5), { timeout: 60000 });
  await p.waitForFunction(() => document.getElementById('lpVideo') && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(800);
  await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
  if (await p.evaluate(() => document.getElementById('lp').classList.contains('sec-collapsed'))) {
    await p.locator('#lp .sec-toggle').first().click();
    await p.waitForTimeout(700);
  }
  const local = ['lpGain', 'lpEqB', 'lpEqM', 'lpEqT', 'lpBal'];
  await forced(true);
  const rows = [];
  for (const id of local) rows.push(await read(id));

  await p.goto(origin + '/?v=dQw4w9WgXcQ', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(3000);
  const mounted = await p.evaluate(() => !!document.getElementById('vol') && document.getElementById('vol').getBoundingClientRect().width > 0);
  assert.ok(mounted, 'the deep link did not mount the control panel, so the panel sliders cannot be measured');
  await forced(true);
  for (const id of ['vol', 'dimRange']) rows.push(await read(id));

  for (const r of rows) {
    if (r.why) { console.log('  ' + r.id + ': ' + r.why); continue; }
    console.log('  ' + r.id + ': background ' + r.bg + ', track edge rows painted ' + (r.top * 100).toFixed(0) + '% top / '
      + (r.bottom * 100).toFixed(0) + '% bottom, middle row ' + (r.mid * 100).toFixed(0) + '%');
  }

  // The plant: the CanvasText edge taken away again has to put the track back to nothing on the same rows.
  const plant = await p.evaluate((ids) => {
    const st = document.createElement('style'); st.id = 'r8470Plant';
    st.textContent = ids.map((id) => '#' + id + '::-webkit-slider-runnable-track{border:none!important}').join('');
    document.head.appendChild(st);
    return !!document.getElementById('r8470Plant');
  }, ['vol', 'dimRange', ...local]);
  assert.ok(plant, 'the plant could not be added');
  const planted = [];
  for (const id of ['vol', 'dimRange']) planted.push(await read(id));
  await p.evaluate(() => { const st = document.getElementById('r8470Plant'); if (st) st.remove(); });
  for (const r of planted) {
    if (r.why) continue;
    console.log('  plant ' + r.id + ': track edge rows painted ' + (r.top * 100).toFixed(0) + '% top / ' + (r.bottom * 100).toFixed(0) + '% bottom');
  }
  const plantedSeen = planted.filter((r) => !r.why && Math.max(r.top, r.bottom) < 0.5).length;
  assert.ok(plantedSeen >= 1, 'with the track edge taken away the track still read as painted, so this check cannot see the defect');
  await forced(false);

  const blank = rows.filter((r) => r.why || (r.top < 0.8 && r.bottom < 0.8));
  assert.deepEqual(blank.map((r) => r.id + (r.why ? ': ' + r.why : ': the track paints ' + (r.top * 100).toFixed(0) + '% of its top edge and '
    + (r.bottom * 100).toFixed(0) + '% of its bottom edge, so in forced-colors mode it is the page colour and the control has no track')), [],
    'sliders with no track in forced-colors mode:\n  ' + blank.map((r) => r.id).join(', '));
  console.log('  ' + rows.length + ' sliders paint their track edge in forced-colors mode, and the plant takes it away');
});
