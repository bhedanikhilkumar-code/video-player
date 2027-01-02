// Round 8392 (worker 4): the contrast instrument has to prove it can score a pair before any sweep trusts it.
//
// A sweep that reports nothing is indistinguishable from an instrument that cannot see anything. So this page holds pairs
// with known ratios - a high one that must pass, one at the AA boundary that must pass, one clearly under it that must
// fail - painted on flat and on a gradient background, and the instrument has to score each within a small tolerance.
// It also has to report the low pair as a finding against the 4.5 threshold, which is the failure direction that matters.
const assert = require('node:assert');
const { decodePNG, ratio, scoreRect, ownPaint } = require('./w4-contrast.cjs');

const PAIRS = [
  { id: 'high', ink: [0, 0, 0], bg: [255, 255, 255], want: 21.0, pass: true, note: 'black on white' },
  { id: 'aa', ink: [0x76, 0x76, 0x76], bg: [255, 255, 255], want: 4.54, pass: true, note: 'the AA boundary grey on white' },
  { id: 'low', ink: [0xb0, 0xb0, 0xb0], bg: [255, 255, 255], want: 2.2, pass: false, note: 'light grey on white' },
  { id: 'onfill', ink: [0xff, 0xff, 0xff], bg: [0x2b, 0x59, 0x4a], want: null, pass: true, note: 'white on a dark fill' },
];

require('./round538-harness.cjs')(async ({ p }) => {
  const hex = (c) => 'rgb(' + c.join(',') + ')';
  const rows = PAIRS.map((x) => '<div class="row" id="' + x.id + '" style="background:' + hex(x.bg) + '">' +
    '<span style="color:' + hex(x.ink) + ';font:400 16px/1.4 system-ui">Contrast ' + x.id + ' sample text</span></div>').join('');
  await p.setViewportSize({ width: 400, height: 400 });
  await p.setContent('<!doctype html><html><body style="margin:0;background:#fff;font-family:system-ui">' +
    '<div id="wrap" style="padding:10px">' + rows +
    '<div id="clipRow" style="display:flex;gap:6px;width:140px;border:10px solid #fff;box-sizing:border-box;overflow-x:auto;background:#fff">' +
    '<a class="chipx" style="flex:none;width:90px;color:#111;background:#eee">first chip</a>' +
    '<a class="chipx" style="flex:none;width:90px;color:#111;background:#eee">second chip</a></div>' +
    '<div class="row" id="grad" style="background:linear-gradient(90deg,#111,#eee)">' +
    '<span style="color:#fff;font:400 16px/1.4 system-ui">Contrast on a gradient</span></div></div></body></html>');
  await p.waitForTimeout(300);
  const shot = await p.screenshot();
  const img = decodePNG(shot);

  const rects = await p.evaluate(() => {
    const out = {};
    for (const id of ['high', 'aa', 'low', 'onfill', 'grad']) {
      const row = document.getElementById(id);
      const span = row.querySelector('span');
      const rr = row.getBoundingClientRect();
      const sr = span.getBoundingClientRect();
      out[id] = { row: { x: rr.left, y: rr.top, w: rr.width, h: rr.height }, text: { x: sr.left, y: sr.top, w: sr.width, h: sr.height } };
    }
    return out;
  });

  for (const pair of PAIRS) {
    const got = scoreRect(img, rects[pair.id].text);
    console.log('  ' + pair.id + ' (' + pair.note + '): measured ' + got.ratio + ':1' +
      (pair.want ? ' against a true ' + pair.want + ':1' : ' (no fixed target: white on a dark fill)'));
    assert.ok(got.ratio && !got.noInk, 'the instrument must find ink in the ' + pair.id + ' sample, not skip it');
    if (pair.want) assert.ok(Math.abs(got.ratio - pair.want) < 0.5,
      'the instrument scored ' + pair.id + ' at ' + got.ratio + ', which is not the true ' + pair.want + ' within half a point');
    const threshold = 4.5;
    const isFinding = got.ratio < threshold;
    assert.equal(isFinding, !pair.pass, 'the instrument must report ' + pair.id + ' as ' + (pair.pass ? 'passing' : 'a finding'));
  }

  // the gradient row: the background is not one colour, so the score has to come from the painted pixels under the glyphs
  const grad = scoreRect(img, rects.grad.text);
  console.log('  gradient row: ' + grad.ratio + ':1, background read as ' + grad.bg.join(','));
  assert.ok(grad.ratio > 1.2 && grad.ratio < 21, 'the gradient row must score something plausible between the extremes');

  // and the instrument must be able to say "nothing here" rather than score an empty rect: the area below the last row
  // is plain page background with no glyphs in it
  const emptyRect = await p.evaluate(() => {
    const last = document.getElementById('grad').getBoundingClientRect();
    return { x: Math.round(last.left + 4), y: Math.round(last.bottom + 20), w: 60, h: 20 };
  });
  const empty = scoreRect(img, emptyRect);
  console.log('  empty rect: ' + JSON.stringify(empty));
  assert.ok(empty.noInk || empty.off, 'a rect with no ink must be reported as such, not scored');

  // a rect clipped away by a scrolling ancestor must not be scored. The chip scrolled out of the row still reports a
  // rect, its text is not painted, and the point under it lands on the row - an ancestor, which the old
  // ancestor-accepting check passed. That is exactly how a neighbour's antialiased edge read as 1.54:1 dim text.
  const clip = await p.evaluate(() => {
    const row = document.getElementById('clipRow');
    // scroll so the first chip's own centre sits inside the row's border band. Overflow clips a scroller's content
    // at the padding edge, so a chip whose centre has crossed into the border is not painted there: the point under
    // its centre belongs to the row, an ancestor, and the old ancestor-accepting check called that the chip's text.
    row.scrollLeft = 50;
    const chips = row.querySelectorAll('.chipx');
    const read = (el) => {
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
      return { self: !!hit && (hit === el || el.contains(hit)), anc: !!hit && hit.contains(el), tag: hit ? hit.tagName.toLowerCase() + (hit.id ? '#' + hit.id : '') : 'none' };
    };
    return { out: read(chips[0]), in: read(chips[1]) };
  });
  console.log('  clipped row: out-of-view chip hits ' + clip.out.tag + ' (self=' + clip.out.self + ', ancestor=' + clip.out.anc +
    '), visible chip hits ' + clip.in.tag + ' (self=' + clip.in.self + ')');
  assert.equal(ownPaint(clip.in.self, clip.in.anc), true, 'a visible chip must pass: the point lands on its own text');
  assert.equal(ownPaint(clip.out.self, clip.out.anc), false, 'a chip scrolled out of view must not be scored');
  assert.equal(clip.out.self || clip.out.anc, true,
    'the control has to be a rect the OLD ancestor-accepting check would have passed, or it proves nothing');

  console.log('PASS: the contrast instrument scores a 21:1, a 4.54:1 and a 2.2:1 pair correctly, reports the 2.2 as a ' +
    'finding against 4.5, reads a gradient background from the paint, refuses to score a rect with no ink, and ' +
    'refuses to score a rect that a scrolling ancestor has clipped away');
});
