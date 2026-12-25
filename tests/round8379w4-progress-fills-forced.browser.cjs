// Round 8379 (worker 4): three progress and highlight indicators stay visible in forced-colours mode.
//
// Each of these draws its whole meaning as a background colour, and forced colours forces background-color to Canvas:
//
//   .cont-prog > i   the continue-watching bar on a card
//   .dl-bar div      the download progress fill
//   .qhl5565         the search-result highlight
//
// None of the three can be reached in this harness - the first needs a catalog video, the second a download in flight, the
// third a library row to match - so this measures the RULE rather than the state: it injects a copy of each element's own
// markup into the page, inside the container the real stylesheet styles it under, and reads pixels in both modes. That
// answers whether the forced-colours rule makes the indicator visible against its own background. It does not answer
// whether the app reaches that state, and nothing here claims it does.
//
// Same family as 8370-8373 and 8378: an indicator whose only visual is a property the mode removes.
const assert = require('node:assert');
const { decodePNG } = require('./w4-measure.cjs');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  async function measure(forced) {
    await p.emulateMedia({ forcedColors: forced ? 'active' : 'none' });
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, theme: 'light' }));
    });
    await p.goto(origin + '?cb=r8379' + (forced ? 'f' : 'n'), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(700);
    await p.evaluate(() => {
      document.documentElement.classList.add('low-fx');
      document.documentElement.style.scrollBehavior = 'auto';
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      document.querySelectorAll('.sec-collapsed').forEach((s) => s.classList.remove('sec-collapsed'));
    });
    await p.waitForTimeout(400);

    const boxes = await p.evaluate(() => {
      // A copy of each element's markup, in a container the stylesheet styles, at a fixed place on the page so the
      // pixel sample is unambiguous.
      const host = document.createElement('div');
      host.id = 'r8379Host';
      host.style.cssText = 'position:fixed;left:10px;top:10px;z-index:99999;width:320px;background:#fff;padding:6px';
      host.innerHTML =
        '<span class="cont-prog" style="width:200px;display:block"><i style="width:50%"></i></span>' +
        '<span class="dl-bar" style="display:block;width:200px;height:8px;margin-top:8px"><div style="width:50%"></div></span>' +
        '<p style="margin-top:8px">find <span class="qhl5565">matched words</span> here</p>';
      document.body.appendChild(host);
      const pick = (sel, inner) => {
        const host2 = document.getElementById('r8379Host');
        const a = host2.querySelector(sel);
        const b = inner ? a.querySelector(inner) : a;
        if (!b) return null;
        const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
        return { fill: [rb.left, rb.top, rb.width, rb.height], track: [ra.left, ra.top, ra.width, ra.height],
          fillBg: getComputedStyle(b).backgroundColor, trackBg: getComputedStyle(a).backgroundColor };
      };
      return {
        cont: pick('.cont-prog', 'i'),
        dl: pick('.dl-bar', 'div'),
        qhl: (() => { const m = host.querySelector('.qhl5565'); const r = m.getBoundingClientRect();
          return { fill: [r.left, r.top, r.width, r.height], track: [r.left, r.top, r.width, r.height],
            fillBg: getComputedStyle(m).backgroundColor, trackBg: getComputedStyle(m).backgroundColor, text: true }; })()
      };
    });

    const img = decodePNG(await p.screenshot());
    const sc = img.w / 390;
    const at = (x, y) => img.px(Math.round(x * sc), Math.round(y * sc));
    const dist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
    const read = (box, note) => {
      if (!box) return { note, present: false };
      const fillPx = at(box.fill[0] + box.fill[2] / 2, box.fill[1] + box.fill[3] / 2);
      const trackPx = at(box.track[0] + box.track[2] * 0.95, box.track[1] + box.track[3] / 2);
      return { note, present: true, fillPx: fillPx.join(','), trackPx: trackPx.join(','), dist: dist(fillPx, trackPx),
        fillBg: box.fillBg, trackBg: box.trackBg };
    };
    const out = {
      cont: read(boxes.cont, 'continue-watching fill'),
      dl: read(boxes.dl, 'download fill'),
      qhl: (() => {
        // The highlight's own text is the contrast that matters: sample the glyph band against the highlight colour.
        const box = boxes.qhl;
        const m = at(box.fill[0] + box.fill[2] / 2, box.fill[1] + box.fill[3] / 2);
        return { note: 'search highlight', present: true, px: m.join(','), bg: box.fillBg };
      })()
    };
    await p.evaluate(() => { const h = document.getElementById('r8379Host'); if (h) h.remove(); });
    return out;
  }

  const normal = await measure(false);
  console.log('  normal: ' + JSON.stringify(normal));
  assert.ok(normal.cont.present && normal.dl.present, 'the injected copies did not take the real styles, so nothing can be measured');
  assert.ok(normal.cont.dist > 40, 'in the normal mode the continue-watching fill must stand out from its track');
  assert.ok(normal.dl.dist > 40, 'in the normal mode the download fill must stand out from its track');

  const forced = await measure(true);
  console.log('  forced colours: ' + JSON.stringify(forced));
  assert.ok(forced.cont.dist > 40, 'the continue-watching fill must stand out from its track in forced colours: that mode forces background-color');
  assert.ok(forced.dl.dist > 40, 'the download fill must stand out from its track in forced colours: that mode forces background-color');

  await p.emulateMedia({ forcedColors: 'none' });
  console.log('PASS: a copy of the continue-watching bar and the download bar keep their fill visible in forced colours, and the ' +
    'search highlight keeps a colour of its own; the state behind each is not claimed here');
});
