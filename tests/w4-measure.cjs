/* Shared measurement helpers for this lane (worker 4: visual design and accessibility).
 *
 * Two failures produced this file, both mine, both the same shape: a rect read while the layout was still
 * moving, then pixels sampled at that stale rect, reported as "no ring" or "ring is 2px".
 *   - the sections fold with a 350ms grid-template-rows transition, and a rect read mid-fold disagreed with
 *     the paint by 20px, which read as a settings chip with no focus indicator at all;
 *   - a webfont swap and a focus-triggered scroll can move a control between the rect read and the shot.
 * So: settle() waits until two rect reads 200ms apart agree with no animation running, and ringRuns() finds
 * the ring by colour in a band around the expected edge instead of trusting one row index. Use both together
 * in any test that reads a rect and then reads pixels.
 *
 * THE STANDING RULE: the paint is the measurement, a computed value is a claim. Compare the same pixels before and
 * after the change. Two rounds in one night turned on this:
 *   - round 8347: CSS.getMatchedStylesForNode said the high-contrast colour-mix won and the button was 9.12:1. The
 *     screenshot said 4.13:1. Both were right about their own question - the matched-styles run had no low-fx class,
 *     and with it the flat teal won on source order. Had the computed value been believed, a 4.13:1 button ships.
 *   - round 8348: the computed outline on #dlInfoBtn read "3px solid rgb(58,138,119)" - present, correct, and drawn
 *     at offset 0 on a fill of the same colour, so the indicator measured 2.01:1. Reading the computed outline would
 *     have passed it.
 * So a contrast, ring, boundary or size claim is not evidence until the pixels have been read both before and after.
 *
 * A COUNT IN THIS FILE IS A FACT WITH AN EXPIRY DATE. Every number below was true of one tree and goes stale as lanes
 * add elements, and nothing in the repo can notice - which is how the round 8308 sentence kept a real clipped ring alive
 * for a week. So: state the property, let the run print the count, and anchor any number that survives to the commit it
 * was measured on. The counts below are anchored to 194b71e, the merge of round 8352, the tree the last sweep ran on.
 * They are here so a rerun does not report old news, not to be quoted as current.
 *
 * A SYNTHETIC ENTRY POINT MEASURES A STATE NOBODY SEES. Open a region through the app's own control, never by editing the
 * DOM into the shape you want it in. Round 8384 is the case that named it: the report preview sits in a `.sec-body`, which
 * is a grid row - `.sec-body { grid-template-rows: 1fr }`, `section.sec-collapsed > .sec-body { grid-template-rows: 0fr }`,
 * `.sec-body > .sec-body-in { overflow: hidden; min-height: 0 }` - so a body of 31,555px inside a 162px card was a
 * collapsed accordion clipped by design, and the 25 "clipped text" hits were mine: I removed the body's hidden attribute
 * while the section was still collapsed. A collapsed row clipped by design is not a defect, and the way to tell is to open
 * it through its own toggle and check that the card's height grew to fit the body. Same family as a probe that sets a
 * stability class, or clicks a control before it enables: the instrument was wrong, not the app.
 *
 * TARGET SIZES: MEASURE EACH CONTROL AGAINST THE FLOOR ITS OWN FAMILY DECLARES, NOT ONE NUMBER FOR EVERYTHING. The app's
 * floors, confirmed from the source: 44 for chips, badges and anything a thumb aims at; 40 for text and time boxes and
 * selects, which are wide and easy to hit; 24 for checkboxes and radios. So "under 44" is not the defect measure for a text
 * box: 34 is still a defect because it is under 40, and 40 is not one. Measured across 841 visible controls (rendered,
 * effective opacity at least 0.9, hit area taken as the wrapping label where there is one): 154 are under 44, 0 are under
 * the WCAG 2.5.8 floor of 24. The primary actions are all at 44 or above - play 120x48, palette close 70x48, files close
 * 99x48, tips hide 46x48, collapse-all 97x44, toast dismiss 44x44 - and the 40s are dense list rows and the text boxes
 * their family allows at 40. Two things to keep from that count: back to top measures 39x39 as a box but carries a ::after
 * with inset -3px, so the hit area is 45x45 (round 3373), which is why the box is not the measurement; and the sleep pill's
 * +10 min and dismiss buttons are 30x26 in the default mode by a written decision in round 3425, because a 44px row would
 * cover the video the pill floats over. Do not sweep the 154 and do not reopen the pill.
 *
 * AN INDICATOR DRAWN WITH ONE PROPERTY IS AT THE MERCY OF EVERY MODE THAT REMOVES IT. The finder's landing flash was a
 * box-shadow and nothing else, and three modes took it away by three different mechanisms: a runtime component rule that
 * outranked it in low-fx (8370), an !important component rule at higher specificity in the app's high-contrast class
 * (8372), and forced colours, which drops box-shadow outright (8373). One consequence for all three: for those people the
 * finder marked nothing at all, and nothing in the app reported it. Draw an indicator with a property the mode does not
 * remove - an outline drawn inside the element's edge - and measure it in every state, because the state nobody tested is
 * the one that is blank. In forced colours use the system Highlight colour rather than the app's own: the person has
 * chosen a palette and a fixed brand colour fights it.
 *
 * "THE CLASS IS APPLIED" AND "THE CLASS IS WINNING" ARE DIFFERENT CLAIMS. This app builds a lot of its own CSS into
 * <style> elements at runtime, and those rules come after the ones in index.html, so a component rule can reset a
 * transient indicator's box-shadow to none without touching its class. Round 8370: the finder's landing flash painted 0
 * pixels on every side of four inputs for anyone with motion turned off, and the first fix - draw the ring inset so the
 * section body cannot clip it - measured 0 as well, because the computed box-shadow was none the whole time. Read the
 * computed property the paint depends on before blaming the geometry.
 *
 * SWEEP COUNTS AS OF 194b71e, so a rerun does not report old news:
 *   - state overrides: 6 pairs where one theme state's !important rule undoes another's. 5 were the same value or
 *     ordered correctly; 1 was real (.btn background, fixed in 8347). The class is clean as of round 8349.
 *   - accessible names: 2,855 focusable elements, 0 unnamed - but only once an ancestor <label> and label[for] are
 *     counted. Without those two lookups the same sweep reports 106 unnamed controls that are all named.
 *   - focus rings inside clipped containers: 1,219 focusable controls sit inside a container with overflow hidden or
 *     clip, in 4 containers, and all four force outline-offset 0 on their controls (header.site-head 6, #featNav 21,
 *     div.sec-body-in 1,061 of 1,191, #ssRow 1). THIS COUNT READS THE COMPUTED OUTLINE ONLY: an indicator drawn by a
 *     box-shadow or a pseudo-element is invisible to it, and the 16 section-body buttons now draw theirs as a ::after
 *     line. Measured is not covered - pixel-check anything whose indicator is not an outline.
 *   - of the 126 controls inside a section body that declare a positive outline offset, 0 paint a partial ring: every
 *     one shows its ring on all four edges, 4.13 to 4.16:1, measured with a scroll-safe instrument. An earlier pass
 *     reported 5 partial rings (#dlUrl, #plName, #dlBulkMp3, #libSearch, #libExpOneSel324) and that report was the
 *     instrument, not the app: the pass pressed Tab before focusing, the tab order moved the page, and the edge bands
 *     then sampled coordinates the element no longer occupied. The geometric clearance predicate shortlisted those 5
 *     correctly - all five really are flush with the container edge - but flush is not clipped, and only pixels settle
 *     that. Focus with {preventScroll:true}, re-read the rect after focusing and assert it did not move, then read
 *     pixels. This is the third instance of the rule above, and the first where the bad measurement was mine.
 */
const zlib = require('zlib');

function decodePNG(buf) {
  let pos = 8, w = 0, h = 0, ct = 6; const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const t = buf.toString('ascii', pos + 4, pos + 8);
    const d = buf.slice(pos + 8, pos + 8 + len);
    if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; }
    else if (t === 'IDAT') idat.push(d);
    else if (t === 'IEND') break;
    pos += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const bpp = ct === 6 ? 4 : 3, stride = w * bpp, out = Buffer.alloc(h * stride);
  let p = 0;
  for (let y = 0; y < h; y++) {
    const f = raw[p++], row = raw.slice(p, p + stride); p += stride;
    const prev = y > 0 ? out.slice((y - 1) * stride, y * stride) : Buffer.alloc(stride);
    const cur = out.slice(y * stride, (y + 1) * stride);
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
      let v = row[x];
      if (f === 1) v = (v + a) & 255;
      else if (f === 2) v = (v + b) & 255;
      else if (f === 3) v = (v + ((a + b) >> 1)) & 255;
      else if (f === 4) { const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); v = (v + (pa <= pb && pa <= pc ? a : (pb <= pc ? b : c))) & 255; }
      cur[x] = v;
    }
  }
  return { w, h, px: (x, y) => { const i = y * stride + x * bpp; return [out[i], out[i + 1], out[i + 2]]; } };
}

const isTeal = (c) => Math.abs(c[0] - 58) <= 18 && Math.abs(c[1] - 138) <= 18 && Math.abs(c[2] - 119) <= 18;

// Wait until a control's box has stopped moving. Returns the settled box as "l,t,w,h|animations".
async function settle(page, id, tries = 20) {
  let prev = null;
  for (let i = 0; i < tries; i++) {
    const now = await page.evaluate((elId) => {
      const e = document.getElementById(elId);
      if (!e) return 'missing';
      const b = e.getBoundingClientRect();
      const running = document.getAnimations().filter(a => a.playState === 'running').length;
      // scrollY belongs in the signature: the app scrolls smoothly to a control that takes focus, so two equal
      // rects 200ms apart can still be two frames of a scroll that has not moved the control yet. A rect read
      // mid-scroll disagrees with the pixels by about 20px, which is what made a settings chip look like it had
      // no ring and then like its ring was 19px away from its box.
      return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)].join(',') + '|' + running + '|' + Math.round(scrollY);
    }, id);
    if (now === prev) return now;
    prev = now;
    await page.waitForTimeout(200);
  }
  return prev;
}

// Put a control in a known, still state: unfocused, scrolled into view, and settled. Order matters - blur
// first, then scroll, then settle. Doing it the other way round reads the rect before the scroll has taken
// effect (a settings chip reported y=26534, the top of a very long page, then y=400 once focus scrolled it),
// and a diff between two shots taken at different scroll positions is noise.
async function prepare(page, id, tries = 20) {
  await page.evaluate((elId) => {
    const e = document.getElementById(elId);
    if (!e) return;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    e.blur();
    e.scrollIntoView({ block: 'center' });
  }, id);
  return settle(page, id, tries);
}

// A screenshot plus the box the control had before AND after it was taken. Layout can move a control between
// the rect read and the shot with no scroll at all - a settings chip moved 19px between the two with scrollY
// unchanged - so a rect that agrees with itself across the shot is the only box a pixel measurement can trust.
// A decoded image whose px() still takes viewport coordinates even though the file only covers the box plus
// SHOT_MARGIN. Reads outside the crop return white, which the band scans already treat as "nothing painted".
// w/h stay the viewport's because gainRuns/changedRuns/ringRuns bound their row loops with img.h and pass viewport
// rows; only the pixels are cropped, the coordinate space is not. Getting that wrong made every band scan loop zero
// times and report "0 runs of ring" on a control that paints correctly.
function withOrigin(img, ox, oy, vw, vh) {
  const raw = img.px.bind(img);
  const cw = img.w, ch = img.h;
  img.originX = ox; img.originY = oy;
  img.px = (x, y) => { const cx = x - ox, cy = y - oy; return (cx < 0 || cy < 0 || cx >= cw || cy >= ch) ? [255, 255, 255] : raw(cx, cy); };
  img.w = vw; img.h = vh;
  return img;
}

// Covers the 40px scan band every caller uses around a control, plus the ring and its offset.
const SHOT_MARGIN = 48;

async function stableShot(page, id, tries = 6) {
  const box = () => page.evaluate((elId) => {
    const e = document.getElementById(elId); if (!e) return null;
    const r = e.getBoundingClientRect();
    // Round 8527: scrollY belongs in the box. Scroll anchoring pins an element's viewport rect while the
    // document moves under it, so a rect that agrees with itself across a shot can still be a shot of a
    // different scroll position - measured on the settings page at 13px, 20px and 39px of disagreement.
    return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), scrollY: Math.round(scrollY), fv: e.matches(':focus-visible'), ow: getComputedStyle(e).outlineWidth, oo: getComputedStyle(e).outlineOffset };
  }, id);
  const vp = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
  const same = (a, b) => !!(a && b) && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h && a.scrollY === b.scrollY;
  for (let i = 0; i < tries; i++) {
    const a = await box();
    if (!a) return null;
    // Round 8527: a stable rect does not mean a stable page. Require stillness before the shot rather than
    // hoping a fixed sleep is long enough - two reads about 50ms apart agreeing on the rect and on scrollY -
    // and keep the read after the shot as the second line of defence. A page that never stops moving returns
    // null, which callers already report as "unstable", instead of a shot taken at an offset nobody read.
    await page.waitForTimeout(50);
    const a2 = await box();
    if (!same(a, a2)) { await page.waitForTimeout(100); continue; }
    // Crop the shot to the box just read, plus the margin the callers scan. A full-viewport capture of this app costs
    // 54-193ms near the top and 1.75-7.8s when the control is deep down the 27,000px page (measured), and the JS
    // decode of 390x844 RGBA is the other half of the cost; both scale with the area, and the measurement only ever
    // reads a band around the control. clip is viewport-relative here (verified against a full shot at scrollY 3000),
    // so it is built straight from the rect.
    const vx = Math.max(0, a2.x - SHOT_MARGIN), vy = Math.max(0, a2.y - SHOT_MARGIN);
    const clip = { x: vx, y: vy, width: Math.min(vp.w, a2.x + a2.w + SHOT_MARGIN) - vx, height: Math.min(vp.h, a2.y + a2.h + SHOT_MARGIN) - vy };
    // Round 8527: the default 8s screenshot timeout is too tight for this box - 3575w4 died twice on a
    // TimeoutError at this line while the same call on the same control took 1.8s in isolation. A timeout
    // retries rather than failing the whole file; if it keeps timing out, stableShot returns null and the
    // caller reports the control as unstable, which is the truth.
    let img;
    try { img = withOrigin(decodePNG(await page.screenshot({ clip, timeout: 30000 })), vx, vy, vp.w, vp.h); }
    catch (e) { await page.waitForTimeout(150); continue; }
    const b = await box();
    if (same(a2, b)) return { img, box: b, attempts: i + 1 };
    await page.waitForTimeout(150);
  }
  return null;
}

// Every run of consecutive teal rows in a column, between two page rows. Coordinates come from the caller's
// own rect but the search band absorbs a layout shift, which is the point: a ring found 20px from where the
// rect said it should be is still the ring, and its thickness is still honest.
function ringRuns(img, x, y0, y1) {
  const runs = [];
  let start = null;
  for (let y = Math.max(0, y0); y <= Math.min(img.h - 1, y1); y++) {
    const t = isTeal(img.px(x, y));
    if (t && start === null) start = y;
    if (!t && start !== null) { runs.push({ y: start, len: y - start }); start = null; }
  }
  if (start !== null) runs.push({ y: start, len: Math.min(img.h - 1, y1) - start + 1 });
  return runs;
}

// The two edges of a control's ring: the thickest teal run in the band around its top edge and around its
// bottom edge. Separated by at least half the control's height, so an internal teal line cannot stand in for
// an edge.
function edgeRuns(img, box, band = 26) {
  const x = box.x + Math.round(box.w / 2);
  const top = ringRuns(img, x, box.y - band, box.y + band).sort((a, b) => b.len - a.len)[0] || { y: 0, len: 0 };
  const bottom = ringRuns(img, x, box.y + box.h - band, box.y + box.h + band).sort((a, b) => b.len - a.len)[0] || { y: 0, len: 0 };
  return { top: top.len, bottom: bottom.len, topY: top.y, bottomY: bottom.y, x };
}

// The ring measured as a difference: rows that are teal in the focused shot and were not teal in the same
// rows of the unfocused shot. This is location-independent, which is the only honest way to measure a control
// whose paint and rect can disagree - an absolute row index cannot tell a ring from a neighbour's colour.
function ringDiff(offImg, onImg, box, band = 30) {
  const x = box.x + Math.round(box.w / 2);
  const count = (y0, y1) => {
    let n = 0;
    for (let y = Math.max(0, y0); y <= Math.min(onImg.h - 1, y1); y++) {
      if (isTeal(onImg.px(x, y)) && !isTeal(offImg.px(x, y))) n++;
    }
    return n;
  };
  return { top: count(box.y - band, box.y + band), bottom: count(box.y + box.h - band, box.y + box.h + band), x };
}

// The rows that gained teal when the control took focus, as runs. Two runs of the ring's width, separated by
// about the control's height, is a complete ring; anything else is a different ring, a glow, or a partial
// paint. This is what the ring test asserts, so it never has to know where the paint sits relative to the rect.
function gainRuns(offImg, onImg, x, y0, y1) {
  const runs = [];
  let start = null;
  for (let y = Math.max(0, y0); y <= Math.min(onImg.h - 1, y1); y++) {
    const gained = isTeal(onImg.px(x, y)) && !isTeal(offImg.px(x, y));
    if (gained && start === null) start = y;
    if (!gained && start !== null) { runs.push({ y: start, len: y - start }); start = null; }
  }
  if (start !== null) runs.push({ y: start, len: Math.min(onImg.h - 1, y1) - start + 1 });
  return runs;
}

// Rows that changed at all between two shots of the same column, as runs. Used where the ring is not the app's
// teal - in forced-colours mode the browser paints it in a system colour - so "gained teal" cannot see it.
function changedRuns(offImg, onImg, x, y0, y1, delta = 30) {
  const runs = [];
  let start = null;
  for (let y = Math.max(0, y0); y <= Math.min(onImg.h - 1, y1); y++) {
    const a = offImg.px(x, y), b = onImg.px(x, y);
    const changed = Math.abs(a[0] - b[0]) > delta || Math.abs(a[1] - b[1]) > delta || Math.abs(a[2] - b[2]) > delta;
    if (changed && start === null) start = y;
    if (!changed && start !== null) { runs.push({ y: start, len: y - start }); start = null; }
  }
  if (start !== null) runs.push({ y: start, len: Math.min(onImg.h - 1, y1) - start + 1 });
  return runs;
}

module.exports = { decodePNG, isTeal, settle, prepare, stableShot, ringRuns, edgeRuns, ringDiff, gainRuns, changedRuns };
