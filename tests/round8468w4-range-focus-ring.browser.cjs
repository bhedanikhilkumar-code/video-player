// Round 8468 (worker 4): the keyboard focus ring on the local player's five sliders is cut off at both ends.
//
// Round 8465 gave those five inputs a 44px box and round 8466 measured what is painted inside it. This round measured
// where the focus ring is painted, and found it missing. The range rule asks for its ring 4px OUTSIDE the box; the
// section body that holds these sliders clips at exactly the box edge, because round 8411 took the range input's 2px
// side margin away and the box and the clip line are now the same line. So the ring's two end caps fall outside the
// clip. Measured on #lpGain at a 44px box: the ring's top edge ran from 14px inside the left edge to 15px inside the
// right one, the caps curved down and stopped dead on the clip line, and the middle row of the ring carried no focus
// colour at all. #vol, which sits in the player panel and not in a section body, draws the same ring closed - its cap
// sits 5-7px left of its own box - so what is wrong is the clip, not the ring.
//
// The check is on the paint, because no computed style can say whether a pixel survived a clip: the ring's own bounding
// box has to sit inside the slider's box, its height has to stay a box ring rather than a hairline, and its middle row
// has to carry focus colour at both ends. The plant puts the outward offset back and has to lose that colour, or the
// check proves nothing.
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

// --teal is #3a8a77; the ring is the only teal paint in the crop, the row behind it is white, the track near-white.
const isRing = ([r, g, b]) => g - r >= 40 && b - r >= 25 && g > 95 && g < 200 && r < 130;

function ringBox(img) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, n = 0;
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
    if (!isRing(img.px(x, y))) continue;
    n++;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return { n, x0, x1, y0, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

// Focus colour at both ends of the ring's middle row: a closed ring, not two dashes that stop at a clip line.
function endsPainted(img, ring, edge) {
  const y = Math.round((ring.y0 + ring.y1) / 2);
  let left = 0, right = 0;
  for (let i = 0; i < edge; i++) {
    if (isRing(img.px(ring.x0 + i, y))) left++;
    if (isRing(img.px(ring.x1 - i, y))) right++;
  }
  return { y, left, right };
}

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const ids = ['lpGain', 'lpEqB', 'lpEqM', 'lpEqT', 'lpBal'];
  await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  const fx = require('./vp-fixtures.cjs');
  await p.locator('#lpFile').setInputFiles(fx.clip('sample.mp4', 5), { timeout: 60000 });
  await p.waitForFunction(() => document.getElementById('lpVideo') && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(800);
  await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
  // section #lp is collapsed by default: its sliders are laid out inside a clipped box and are not on screen until it
  // is opened the way a person opens it. Every measurement below is of a control that is on screen and reachable.
  if (await p.evaluate(() => document.getElementById('lp').classList.contains('sec-collapsed'))) {
    await p.locator('#lp .sec-toggle').first().click();
    await p.waitForTimeout(700);
  }
  const client = await p.context().newCDPSession(p);
  await client.send('DOM.enable');
  await client.send('CSS.enable');
  const { root } = await client.send('DOM.getDocument');

  const bringIntoView = async (id) => {
    for (let i = 0; i < 8; i++) {
      const r = await p.evaluate((i2) => { const b = document.getElementById(i2).getBoundingClientRect(); return { y: b.y, h: b.height }; }, id);
      if (r.y > 60 && r.y + r.h < 700) return true;
      await p.evaluate(([i2, dy]) => window.scrollTo(0, window.scrollY + dy), [id, r.y - 300]);
      await p.waitForTimeout(280);
    }
    return false;
  };

  const focusAndCrop = async (id) => {
    if (!(await bringIntoView(id))) return { id, why: 'the slider could not be walked into the viewport' };
    const { nodeId } = await client.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#' + id });
    if (!nodeId) return { id, why: 'not in the document' };
    await client.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: ['focus-visible'] });
    await p.evaluate((i2) => document.getElementById(i2).focus(), id);
    await p.waitForTimeout(250);
    const info = await p.evaluate((i2) => {
      const el = document.getElementById(i2), b = el.getBoundingClientRect(), s = getComputedStyle(el);
      return { x: b.x, y: b.y, w: b.width, h: b.height, offset: s.outlineOffset, width: s.outlineWidth,
        hit: document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2) === el };
    }, id);
    const pad = 26;
    const x0 = Math.max(0, info.x - pad), y0 = Math.max(0, info.y - pad);
    const shot = await p.screenshot({ clip: { x: x0, y: y0, width: Math.min(1280 - x0, info.w + pad * 2), height: Math.min(720 - y0, info.h + pad * 2) } });
    const img = decode(shot);
    return { id, info, img, box: { x: info.x - x0, y: info.y - y0, w: info.w, h: info.h } };
  };

  const read = (r) => {
    const ring = ringBox(r.img);
    const ends = endsPainted(r.img, ring, 10);
    return { ring, ends };
  };

  const rows = [];
  for (const id of ids) {
    const r = await focusAndCrop(id);
    if (r.why) { rows.push({ id, why: r.why }); continue; }
    const { ring, ends } = read(r);
    console.log('  ' + id + ': box ' + Math.round(r.box.w) + 'x' + Math.round(r.box.h) + ' offset ' + r.info.offset
      + ', ring ' + ring.n + 'px in a ' + ring.w + 'x' + ring.h + ' box at x ' + ring.x0 + '..' + ring.x1
      + ' (slider box x ' + Math.round(r.box.x) + '..' + Math.round(r.box.x + r.box.w) + ')'
      + ', middle row y=' + ends.y + ' ends painted left ' + ends.left + ' right ' + ends.right);
    rows.push({ id, box: r.box, ring, ends });
  }

  const broken = [];
  for (const r of rows) {
    if (r.why) { broken.push(r.id + ': ' + r.why); continue; }
    if (r.ring.n < 200) broken.push(r.id + ': only ' + r.ring.n + ' focus-colour pixels, so there is no ring to read');
    if (r.ring.x0 < Math.round(r.box.x) - 1 || r.ring.x1 > Math.round(r.box.x + r.box.w) + 1) {
      broken.push(r.id + ': the ring runs x ' + r.ring.x0 + '..' + r.ring.x1 + ', outside the slider box x '
        + Math.round(r.box.x) + '..' + Math.round(r.box.x + r.box.w) + ', where the section body clips it');
    }
    if (r.ring.h < 30) broken.push(r.id + ': the ring is only ' + r.ring.h + 'px tall, so it no longer reads as a box around the control');
    if (r.ends.left === 0 || r.ends.right === 0) {
      broken.push(r.id + ': the ring is open - its middle row carries focus colour at neither end (left ' + r.ends.left
        + ', right ' + r.ends.right + ' px), so the caps were cut by the section body');
    }
  }

  // The plant: the outward offset put back has to lose the ring's ends, or this check cannot see the defect it is for.
  const planted = await p.evaluate((list) => {
    const st = document.createElement('style');
    st.id = 'r8468Plant';
    st.textContent = list.map((id) => '#' + id + ':focus-visible').join(',') + '{outline-offset:4px!important}';
    document.head.appendChild(st);
    return true;
  }, ids);
  assert.ok(planted, 'the plant could not be added');
  const plantedRows = [];
  for (const r of rows) {
    if (r.why) continue;
    const again = await focusAndCrop(r.id);
    const { ring, ends } = read(again);
    plantedRows.push({ id: r.id, ring, ends });
  }
  await p.evaluate(() => { const st = document.getElementById('r8468Plant'); if (st) st.remove(); });
  const plantSeen = plantedRows.filter((r) => r.ends.left === 0 || r.ends.right === 0).length;
  for (const r of plantedRows) console.log('  plant ' + r.id + ': ring ' + r.ring.n + 'px in a ' + r.ring.w + 'x' + r.ring.h + ' box, ends painted left ' + r.ends.left + ' right ' + r.ends.right);
  assert.ok(plantSeen >= 1, 'with the outward offset put back every ring still read as closed, so this check cannot see the cut');

  assert.deepEqual(broken, [], 'the keyboard focus ring is not a closed ring inside its control:\n  ' + broken.join('\n  '));
  console.log('  ' + rows.length + ' sliders draw a closed focus ring inside their own box, and the outward offset loses it');
});
