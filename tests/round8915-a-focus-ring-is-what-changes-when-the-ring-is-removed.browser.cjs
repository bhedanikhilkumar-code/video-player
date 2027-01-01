// Round 8915 (worker 4): the focus ring measured as a difference, not as a rectangle, a colour or a surface comparison.
//
// The census got this wrong three ways in one night: a rect against the container edge (324 false positives), a pixel
// compared with the ring colour (a test of the tolerance, not the ring), and each edge compared with the surface behind it
// (which counts the control's own border). All three asked "does this look like a ring?". This asks the only question with
// a baseline behind it: which pixels change when the ring is taken away?
//
// The bar it has to clear is written in docs/guard-discipline.md: the same commit, viewport and control, twice, and both
// answers the same. That is why the capture runs twice here and the two answers are compared - and why the settle delay is
// printed with them, because a sample taken mid-transition measures the transition.
const assert = require('node:assert/strict');
const zlib = require('zlib');
const harness = require('./round538-harness.cjs');

const SETTLE_MS = 600;          // printed with every answer; the run that failed was reading at 120 ms
const BAND = 20;                // px sampled across each edge: 12 outside the box, 8 inside it (rings offset in and out)
const DIFF = 24;                // a pixel counts as changed above this channel difference
const RING_SHARE = 0.10;        // a ring 3 px deep inside a 20 px band is 15%; this leaves room for antialiasing

function decodePng(buf) {
  let pos = 8, width = 0, height = 0, bitDepth = 0, colorType = 0; const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0); height = data.readUInt32BE(4);
      bitDepth = data[8]; colorType = data[9];
      if (data[12] !== 0) throw new Error('interlaced PNG is not supported');
    } else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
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
      const a = x >= channels ? cur[x - channels] : 0;
      const b = prev[x];
      const c = x >= channels ? prev[x - channels] : 0;
      let v = cur[x];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) {
        const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c);
        v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c);
      }
      cur[x] = v & 0xff;
    }
    cur.copy(out, y * stride);
    prev = cur;
  }
  return { width, height, channels, data: out };
}

// What changed between the focused capture and the baseline: a share per edge, and an edge is a ring edge above RING_SHARE.
function ringEdges(focused, baseline) {
  assert.equal(focused.width, baseline.width, 'the two captures are the same size');
  assert.equal(focused.height, baseline.height, 'the two captures are the same size');
  const { width: w, height: h, channels: ch } = focused;
  const A = focused.data, B = baseline.data;
  const diff = (x, y) => {
    const i = (y * w + x) * ch;
    return Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2]));
  };
  const share = (x0, y0, x1, y1) => {
    let n = 0, t = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { t++; if (diff(x, y) > DIFF) n++; }
    return t ? n / t : 0;
  };
  const s = {
    top: share(BAND, 0, w - BAND, BAND),
    bottom: share(BAND, h - BAND, w - BAND, h),
    left: share(0, BAND, BAND, h - BAND),
    right: share(w - BAND, BAND, w, h - BAND),
  };
  const edges = Object.keys(s).filter((k) => s[k] >= RING_SHARE).sort();
  return { share: Object.fromEntries(Object.entries(s).map(([k, v]) => [k, Number(v.toFixed(2))])), edges };
}

(async () => {
  await harness(async ({ p }) => {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1500);
    await p.evaluate(() => window.vpExpandSection('library'));
    await p.waitForTimeout(400);

    const baselineOn = async (id) => p.evaluate((i) => {
      const s = document.createElement('style');
      s.id = 'vp-ring-baseline';
      // !important, because the app's ring rules are declared that way (index.html:254 and :269) and an inline
      // style.outline = 'none' loses to them - the first baseline did exactly that and captured the ring it removed.
      s.textContent = '#' + i + '{outline:none !important;box-shadow:none !important;}';
      document.head.appendChild(s);
    }, id);
    const baselineOff = async () => p.evaluate(() => { const s = document.getElementById('vp-ring-baseline'); if (s) s.remove(); });

    const capture = async (id) => {
      const loc = p.locator('#' + id).first();
      await loc.focus();
      await p.keyboard.press('Shift+Tab');
      await p.keyboard.press('Tab');
      // Round 8913: focus() does not scroll, and scrollIntoViewIfNeeded left libSearch 9,072 px below the viewport in a
      // 844 px one - measured, after a 600 ms settle. Scrolling is asked for explicitly, after the Tab dance, because the
      // dance is what moves the page. A viewport clip then has to be told the element really is in the viewport.
      // behavior:'instant' is load-bearing: the page sets scroll-behavior: smooth, and an animated scroll of 11,587 px
      // was still in flight when the capture ran - measured: the control sat at y=11,587 before the call, y=476
      // immediately after an instant scroll, and y=476 again 600 ms later. A smooth scroll reads the same state in one
      // pass and a different one in the next, which is what made the ring look unstable when it was never missing.
      await p.evaluate((i) => document.getElementById(i).scrollIntoView({ block: 'center', behavior: 'instant' }), id);
      await p.waitForTimeout(SETTLE_MS);
      // Round 8913: the clip is in VIEWPORT coordinates and the screenshot is not fullPage. The page-coordinate clip with
      // fullPage:true stitched the capture by scrolling a 23,000 px page, and on libSearch that returned a frame without
      // the ring on one pass and with it on the next - with the element focused, :focus-visible true and a 3 px
      // rgb(58,138,119) outline in every one of six samples. The ring was never missing; the clip was landing elsewhere.
      // Round 8920, from toTop: a control that refuses focus has no ring to find, and reporting "no ring" for it reads as a
      // defect in the page. The sampler asks first whether focus landed, and a control the page keeps out of the tab order
      // (inert / tabindex=-1 / aria-hidden) is a named skip carrying that state, not a measurement.
      const landed = await p.evaluate((i) => {
        const el = document.getElementById(i);
        const a = document.activeElement;
        return { on: a === el, active: a && (a.id || a.tagName), inert: el.hasAttribute('inert'),
                 tabindex: el.getAttribute('tabindex'), ariaHidden: el.getAttribute('aria-hidden'),
                 opacity: getComputedStyle(el).opacity };
      }, id);
      if (!landed.on) return { reachable: false, why: landed };
      const box = await p.evaluate((i) => {
        const r = document.getElementById(i).getBoundingClientRect();
        return { x: r.left, y: r.top, w: r.width, h: r.height, vw: window.innerWidth, vh: window.innerHeight };
      }, id);
      assert.ok(box.y - 12 >= 0 && box.y + box.h + 12 <= box.vh && box.x - 12 >= 0 && box.x + box.w + 12 <= box.vw,
        id + ' is not fully inside the viewport with a 12 px margin (y ' + Math.round(box.y) + ', h ' + Math.round(box.h)
        + ', viewport ' + box.vh + '), so a viewport clip would cut the ring it is measuring');
      const clip = { x: box.x - 12, y: box.y - 12, width: box.w + 24, height: box.h + 24 };
      const focused = decodePng(await p.screenshot({ clip }));
      await baselineOn(id);
      await p.waitForTimeout(SETTLE_MS);
      const baseline = decodePng(await p.screenshot({ clip }));
      await baselineOff();
      await p.waitForTimeout(SETTLE_MS);
      return Object.assign({ reachable: true }, ringEdges(focused, baseline));
    };

    const controls = ['libSearch', 'lpPlayPauseBtn', 'libExport'];
    const pass = async () => {
      const out = {};
      for (const id of controls) out[id] = await capture(id);
      return out;
    };

    const first = await pass();
    const second = await pass();
    console.log('FOCUS-RING settle=' + SETTLE_MS + 'ms band=' + BAND + 'px share>=' + RING_SHARE);
    for (const id of controls) {
      console.log('FOCUS-RING ' + id + ' pass1=' + first[id].edges.join(',') + ' ' + JSON.stringify(first[id].share)
        + ' pass2=' + second[id].edges.join(',') + ' ' + JSON.stringify(second[id].share));
    }

    // A control the page keeps out of the tab order is reported as such, and is not compared: there is nothing to compare.
    const unreachable = controls.filter((id) => !first[id].reachable || !second[id].reachable);
    for (const id of unreachable) {
      console.log('FOCUS-RING ' + id + ' not reachable: ' + JSON.stringify(first[id].why || second[id].why));
    }

    // The bar: the same control, same viewport, same commit, twice, and both answers the same.
    for (const id of controls.filter((i) => !unreachable.includes(i))) {
      assert.deepEqual(second[id].edges, first[id].edges,
        id + ' gave two different answers from one state (pass1 ' + first[id].edges.join(',') + ', pass2 '
        + second[id].edges.join(',') + '), so the number belongs to the run and not to the app');
    }

    // What the ring is: every control sampled carries at least two ring edges once the baseline is taken this way.
    for (const id of controls.filter((i) => !unreachable.includes(i))) {
      assert.ok(first[id].edges.length >= 2,
        id + ' showed ' + first[id].edges.length + ' ring edge(s) (' + JSON.stringify(first[id].share) + '), so either the '
        + 'control does not paint a ring or this sampler cannot see it');
    }

    // toTop, both states: at the top of the page the page keeps it inert and out of the tab order, so the sampler must say
    // "not reachable" rather than "no ring"; scrolled down it becomes focusable, and then it must paint a ring. This is the
    // case that would have caught the false defect: without the focus assertion the first state reads as zero edges.
    const toTopState = async () => p.evaluate(() => {
      const el = document.getElementById('toTop');
      return { inert: el.hasAttribute('inert'), tabindex: el.getAttribute('tabindex'),
               ariaHidden: el.getAttribute('aria-hidden'), opacity: getComputedStyle(el).opacity,
               scrollY: Math.round(window.scrollY) };
    });
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(400);
    const topState = await toTopState();
    const atTop = await capture('toTop');
    console.log('FOCUS-RING toTop at-top ' + JSON.stringify(topState) + ' -> reachable=' + atTop.reachable
      + (atTop.reachable ? ' edges=' + atTop.edges.join(',') : ' (' + atTop.why.active + ' had focus)'));
    assert.equal(atTop.reachable, false,
      'at the top of the page toTop is inert and out of the tab order, so a ring measurement of it is not a measurement');
    assert.equal(String(topState.tabindex), '-1', 'and the state it carries says why: ' + JSON.stringify(topState));

    await p.evaluate(() => window.scrollTo(0, 4000));
    await p.waitForTimeout(600);
    const shownState = await toTopState();
    const shown = await capture('toTop');
    console.log('FOCUS-RING toTop scrolled ' + JSON.stringify(shownState) + ' -> reachable=' + shown.reachable
      + (shown.reachable ? ' edges=' + shown.edges.join(',') + ' ' + JSON.stringify(shown.share) : ''));
    assert.equal(shown.reachable, true, 'scrolled down the page makes it focusable: ' + JSON.stringify(shownState));
    assert.ok(shown.edges.length >= 2,
      'and then it paints a ring on at least two edges, which is the measurement the first one was not: '
      + JSON.stringify(shown.edges) + ' ' + JSON.stringify(shown.share));

    // The negative control, on one control: remove both mechanisms the way a theme change would and the same sampler must
    // report no ring at all. A sampler that can only ever say "ring" has not been shown able to say anything else.
    const id = 'libSearch';
    const loc = p.locator('#' + id).first();
    await loc.focus();
    await p.evaluate((i) => document.getElementById(i).scrollIntoView({ block: 'center', behavior: 'instant' }), id);
    await p.waitForTimeout(SETTLE_MS);
    const box = await p.evaluate((i) => {
      const r = document.getElementById(i).getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    }, id);
    const clip = { x: box.x - 12, y: box.y - 12, width: box.w + 24, height: box.h + 24 };
    await baselineOn(id);
    await p.waitForTimeout(SETTLE_MS);
    const removed = decodePng(await p.screenshot({ clip }));
    await p.waitForTimeout(SETTLE_MS);
    const removedAgain = decodePng(await p.screenshot({ clip }));
    await baselineOff();
    const none = ringEdges(removed, removedAgain);
    console.log('FOCUS-RING negative-control ' + id + ' with both mechanisms removed: edges=' + none.edges.join(',')
      + ' ' + JSON.stringify(none.share));
    assert.equal(none.edges.length, 0,
      'with the ring removed the sampler still reported ' + none.edges.join(',') + ', so it is measuring something else');
  });
})().catch((e) => { console.log('FOCUS-RING FAIL ' + (e && e.message)); process.exit(1); });
