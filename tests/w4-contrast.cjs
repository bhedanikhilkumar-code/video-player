// Shared contrast instrument for this lane: read the pixels behind a text rect and score the pair.
//
// Two corrections are baked in, both learned the hard way (round 8392):
//   - the rect has to be in the document's coordinate space, not the window's: an inner scroller can move while
//     window.scrollY stays 0, and every rect then points at the wrong paint;
//   - the analysis clamps to the document's own height, not to the image's: a full-page capture can be taller than the
//     page a person can reach, and content laid out past the document end is not on the page.
//
// background = the most common colour in the rect; ink = the pixel farthest from it, which is the glyph core rather than
// a blended edge. scoreRect returns null when the rect holds no ink (nothing but the background), so a rect that paints
// nothing is skipped and counted rather than scored as a failure.
//
// Round 8394: a rect only measures its own text when the point under its centre lands on that element or on something
// inside it (ownPaint below). A chip scrolled out of an overflow-x row still reports a rect while its text is clipped
// away, and the point under it then lands on the row - an ancestor, which contains the chip. A check that accepted an
// ancestor scored a neighbour's antialiased edge as the chip's text: 1.54:1 reported on a pair that is really 7.05:1.
// Reproducing that in a control needs a border, not padding: overflow clips a scroller's content at the padding edge,
// and Chrome paints content right up to it, so a plain padded scroller never puts the centre over the ancestor. Give
// the scroller a border and scroll until the chip's centre sits in the border band, and the case appears.
const { decodePNG } = require('./w4-measure.cjs');

function lum(c) {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
}
function ratio(a, b) {
  const l1 = lum(a), l2 = lum(b);
  const hi = Math.max(l1, l2), lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}
function scoreRect(img, rect) {
  const W = img.w, H = img.h, pxAt = img.px;
  const x0 = Math.max(0, Math.round(rect.x)), y0 = Math.max(0, Math.round(rect.y));
  const x1 = Math.min(W, Math.round(rect.x + rect.w)), y1 = Math.min(H, Math.round(rect.y + rect.h));
  if (x1 - x0 < 3 || y1 - y0 < 3) return { off: true };
  const hist = new Map();
  for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) {
    const c = pxAt(x, y);
    const k = (c[0] << 16) | (c[1] << 8) | c[2];
    hist.set(k, (hist.get(k) || 0) + 1);
  }
  let bgKey = 0, bgN = -1;
  for (const [k, n] of hist) if (n > bgN) { bgN = n; bgKey = k; }
  const bg = [(bgKey >> 16) & 255, (bgKey >> 8) & 255, bgKey & 255];
  let ink = null, best = 0;
  for (const k of hist.keys()) {
    const c = [(k >> 16) & 255, (k >> 8) & 255, k & 255];
    const r = ratio(bg, c);
    if (r > best) { best = r; ink = c; }
  }
  if (!ink || best < 1.2) return { noInk: true };
  return { ratio: Math.round(best * 100) / 100, bg, ink, coverage: 1 - bgN / ((x1 - x0) * (y1 - y0)) };
}
const isLarge = (fs, fw) => fs >= 24 || (fs >= 18.66 && fw >= 700);
// Does the point under a text rect land on that element's own paint?
//
// A rect only shows its own text when the point under its centre lands on the element or on something inside it.
// A chip scrolled out of an overflow-x row still reports a rect, its text is clipped away, and the point under it
// lands on the row - an ancestor, which contains the chip. A capture that accepted an ancestor scored the
// neighbour's antialiased edge as the chip's text and reported 1.54:1 on a pair that is really 7.05:1.
const ownPaint = (hitIsSelf, hitIsAncestor) => !!hitIsSelf && !(hitIsAncestor && !hitIsSelf);
module.exports = { decodePNG, lum, ratio, scoreRect, isLarge, ownPaint };
