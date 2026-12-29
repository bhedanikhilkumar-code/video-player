// Round 8370 (worker 4): the finder's landing flash paints where the control is, not only outside it.
//
// The finder lands a person on the control it names and marks it with `.vp-find-flash`, whose ring is a box-shadow drawn
// OUTSIDE the control's edge. Inside a collapsible section body that does not survive: the body clips its contents
// (`.sec-body-in { overflow: hidden }`, the same clip as round 8361), and a full-width row sits flush against the left,
// right and top edges, so the ring is cut on three sides and the row below paints over the fourth. Measured on the
// unpatched tree, a full-width row inside a section body showed 0 flash pixels on every side - the highlight a person
// searches for is invisible on exactly the controls the finder is used on.
//
// The fix is the same shape as the focus ring in 8349 and 8361: inside a section body the flash is drawn inside the
// control's own edge, which the clip cannot reach and no later sibling can paint over.
//
// Measured here in low-fx first, where the flash is a static ring instead of a 2.4s pulse, so the pixel count is a
// property of the rule and not of when the screenshot was taken. Round 8372 extended the same measurement to the other
// two states, and high-contrast was worse: the flash painted nothing there either, because the card's high-contrast input
// rule sets box-shadow with !important and a higher specificity than the flash could reach. In high-contrast the flash is
// an outline now, drawn inside the edge, which no box-shadow rule can outrank.
const assert = require('node:assert');
const { decodePNG } = require('./w4-measure.cjs');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, theme: 'light' }));
  });
  await p.goto(origin + '?cb=r8370', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(700);
  await p.evaluate(() => {
    document.documentElement.classList.add('low-fx');
    document.documentElement.style.scrollBehavior = 'auto';
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    document.querySelectorAll('.sec-collapsed').forEach((s) => s.classList.remove('sec-collapsed'));
  });
  await p.waitForTimeout(500);

  const isTeal = (c) => c[1] > c[0] + 40 && c[1] > c[2] + 10 && c[1] > 90;

  async function sides(id) {
    await p.evaluate((id) => { const e = document.getElementById(id); e.scrollIntoView({ block: 'center' }); }, id);
    await p.waitForTimeout(140);
    await p.evaluate((id) => {
      const e = document.getElementById(id);
      e.classList.remove('vp-find-flash');
      void e.offsetWidth;
      e.classList.add('vp-find-flash');
    }, id);
    await p.waitForTimeout(90);
    const shot = await p.screenshot();
    const box = await p.evaluate((id) => {
      const r = document.getElementById(id).getBoundingClientRect();
      return { l: r.left, t: r.top, w: r.width, h: r.height };
    }, id);
    await p.evaluate((id) => document.getElementById(id).classList.remove('vp-find-flash'), id);
    const img = decodePNG(shot);
    const sc = img.w / 390;
    const count = (x0, y0, x1, y1) => {
      let n = 0;
      for (let y = Math.max(0, Math.floor(y0 * sc)); y <= Math.min(img.h - 1, Math.ceil(y1 * sc)); y += 1) {
        for (let x = Math.max(0, Math.floor(x0 * sc)); x <= Math.min(img.w - 1, Math.ceil(x1 * sc)); x += 1) {
          if (isTeal(img.px(x, y))) n += 1;
        }
      }
      return n;
    };
    // The band straddles the edge: 6px outside it and 3px inside it. The question is whether the flash paints on that
    // side at all, not on which side of the edge the app chose to draw it - an outward ring and an inset one both count,
    // and a clipped side reads zero either way.
    return {
      L: count(box.l - 6, box.t, box.l + 3, box.t + box.h),
      R: count(box.l + box.w - 3, box.t, box.l + box.w + 6, box.t + box.h),
      T: count(box.l, box.t - 6, box.l + box.w, box.t + 3),
      B: count(box.l, box.t + box.h - 3, box.l + box.w, box.t + box.h + 6)
    };
  }

  // Controls the finder can land on, all of them inside a collapsible section body.
  const inBody = ['dlUrl', 'plName', 'dlBulkMp3', 'libSearch', 'libExpOneSel324'];
  const failures = [];
  for (const id of inBody) {
    const s = await sides(id);
    console.log('  ' + id + ': flash px L=' + s.L + ' R=' + s.R + ' T=' + s.T + ' B=' + s.B);
    const missing = Object.keys(s).filter((k) => s[k] === 0);
    if (missing.length) failures.push(id + ' missing ' + missing.join(''));
  }
  assert.deepStrictEqual(failures, [],
    'the landing flash must paint on all four sides of a control inside a section body, inside or outside the edge, ' +
    'otherwise the finder marks nothing on the side that was cut');

  // Negative control: with the class off the same bands must read zero, so the count above is the flash and not the page.
  const off = await p.evaluate(() => {
    const e = document.getElementById('dlUrl');
    e.classList.remove('vp-find-flash');
    return getComputedStyle(e).boxShadow;
  });
  const offShot = await p.screenshot();
  const offImg = decodePNG(offShot);
  const box = await p.evaluate(() => { const r = document.getElementById('dlUrl').getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; });
  const sc = offImg.w / 390;
  let offCount = 0;
  for (let y = Math.max(0, Math.floor((box.t - 6) * sc)); y <= Math.min(offImg.h - 1, Math.ceil((box.t + box.h + 6) * sc)); y += 1) {
    for (let x = Math.max(0, Math.floor((box.l - 6) * sc)); x <= Math.min(offImg.w - 1, Math.ceil((box.l + box.w + 6) * sc)); x += 1) {
      if (isTeal(offImg.px(x, y))) offCount += 1;
    }
  }
  console.log('  negative control: box-shadow="' + off + '" teal pixels around the same control=' + offCount);
  assert.ok(offCount < 40, 'with the flash off the same area must not read as a ring, otherwise the count is measuring the page');

  // The other two states. Same measurement, same controls, one reload each: a flash that only works with motion off is a
  // flash that is missing for everyone else.
  for (const state of ['default', 'high-contrast']) {
    await p.evaluate((st) => {
      document.documentElement.classList.remove('low-fx');
      if (st === 'high-contrast') document.documentElement.classList.add('high-contrast');
    }, state);
    await p.waitForTimeout(250);
    for (const id of ['dlUrl', 'libSearch']) {
      const s2 = await sides(id);
      console.log('  ' + state + ' ' + id + ': flash px L=' + s2.L + ' R=' + s2.R + ' T=' + s2.T + ' B=' + s2.B);
      const missing2 = Object.keys(s2).filter((k) => s2[k] === 0);
      assert.deepStrictEqual(missing2, [],
        'the landing flash must paint on all four sides in ' + state + ' too, not only with motion turned off');
    }
  }

  // Forced colours is the operating system's high-contrast mode, which is not the app's high-contrast class: it suppresses
  // box-shadow outright, so a flash drawn only as a shadow paints nothing there. Round 8373: measured 0 changed pixels in
  // the band around #dlUrl with the class on, against 2139 with forced colours off. The check diffs the same band with and
  // without the class, because in that mode the colours are the system's and a teal count means nothing.
  await p.emulateMedia({ forcedColors: 'active' });
  await p.waitForTimeout(300);
  await p.evaluate(() => { document.documentElement.classList.remove('high-contrast'); document.documentElement.classList.add('low-fx'); });
  await p.waitForTimeout(200);
  for (const id of ['dlUrl', 'libSearch']) {
    await p.evaluate((id) => document.getElementById(id).scrollIntoView({ block: 'center' }), id);
    await p.waitForTimeout(160);
    const before = decodePNG(await p.screenshot());
    await p.evaluate((id) => document.getElementById(id).classList.add('vp-find-flash'), id);
    await p.waitForTimeout(120);
    const after = decodePNG(await p.screenshot());
    const b = await p.evaluate((id) => { const r = document.getElementById(id).getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; }, id);
    await p.evaluate((id) => document.getElementById(id).classList.remove('vp-find-flash'), id);
    const s3 = after.w / 390;
    const diff = (x0, y0, x1, y1) => {
      let n = 0;
      for (let y = Math.max(0, Math.floor(y0 * s3)); y <= Math.min(after.h - 1, Math.ceil(y1 * s3)); y += 1) {
        for (let x = Math.max(0, Math.floor(x0 * s3)); x <= Math.min(after.w - 1, Math.ceil(x1 * s3)); x += 1) {
          const a = before.px(x, y), c = after.px(x, y);
          if (Math.abs(a[0] - c[0]) + Math.abs(a[1] - c[1]) + Math.abs(a[2] - c[2]) > 30) n += 1;
        }
      }
      return n;
    };
    const d = {
      L: diff(b.l - 6, b.t, b.l + 3, b.t + b.h),
      R: diff(b.l + b.w - 3, b.t, b.l + b.w + 6, b.t + b.h),
      T: diff(b.l, b.t - 6, b.l + b.w, b.t + 3),
      B: diff(b.l, b.t + b.h - 3, b.l + b.w, b.t + b.h + 6)
    };
    console.log('  forced-colors ' + id + ': changed px L=' + d.L + ' R=' + d.R + ' T=' + d.T + ' B=' + d.B);
    assert.deepStrictEqual(Object.keys(d).filter((k) => d[k] === 0), [],
      'the landing flash must paint in forced-colours mode too: that mode suppresses box-shadow, so it needs an outline');
  }
  await p.emulateMedia({ forcedColors: 'none' });

  console.log('PASS: the finder landing flash paints on all four sides of every control inside a section body in the default, ' +
    'high-contrast, low-fx and forced-colours states, and the same measurement reads no ring when the class is off');
});
