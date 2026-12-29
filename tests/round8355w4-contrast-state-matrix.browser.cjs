// Round 8355 (worker 4): the OS-contrast guard from 8354 covered two states - the app as it ships, and the OS asking for
// more contrast. That was not enough, and tonight is the proof: 8347's defect only appeared in high-contrast + low-fx,
// and a second one of the same shape lived in low-fx alone (html.low-fx .btn painted flat var(--teal), 4.13:1 against
// its white label, currently losing to a later color-mix rule and so invisible until that rule moves).
//
// So this measures the full four-state matrix - default, high-contrast, low-fx, both - with the OS contrast feature off
// and on, for one selector from each group the @media (prefers-contrast:more) blocks touch. Every cell must clear its
// own AA threshold, and no cell may paint worse than the same app state with the feature off. Four states rather than
// two is the point: the next landmine appears in whichever cell nobody thought to look at.
//
// The negative control at the end re-arms a flat teal .btn at ID specificity and requires the measurement to fall under
// 4.5, so the instrument is shown able to see the defect before the matrix is trusted.
//
// WHY THIS REPLACES tests/round8354w4-os-contrast-guard.test.cjs, which is deleted here: the older guard measured two
// states and sampled the whole element box; this one measures four states and samples the union of the text node's
// client rects, which is the only colour a text-contrast number can honestly be about (whole-box sampling read #loadBtn
// at 2.08:1 against a highlight the label never sits on). One assertion is WEAKER here and it is stated rather than
// dropped: 8354 required every target's OS-contrast cell to be no worse than its own feature-off cell, this requires it
// for .btn only, with half a ratio point of tolerance, because the OS block also sets border-width: 2px and that shifts
// the sampled glyph band by a pixel (4.76 -> 4.63 measured). Every other target is held to its AA threshold alone.
//
// And the lesson that produced the four states, in one sentence, because it cost three rounds: a probe that sets a
// stability class is measuring the state that class produces, not the state the person sees - every button measurement
// from 8343 to 8354 ran with low-fx on, and low-fx deletes the ::before sheen that was failing.
//
// Two exclusions, stated rather than silently skipped: .site-head .brand and #linkHeading paint their text with a
// gradient fill and a transparent fill colour when their animation is at rest, which this method reads as 1.00 against
// their own background. Instrument limit, not a finding.
const assert = require('node:assert');

const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const ratio = (a, b) => { const la = lum(a), lb = lum(b); return Math.round(((Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)) * 100) / 100; };
const parseC = (s) => { const sm = /color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)/.exec(s);
  if (sm) return [Math.round(+sm[1] * 255), Math.round(+sm[2] * 255), Math.round(+sm[3] * 255), sm[4] === undefined ? 1 : +sm[4]];
  const m = /rgba?\(([^)]+)\)/.exec(s); if (m) { const q = m[1].split(',').map(parseFloat); return [q[0], q[1], q[2], q.length > 3 ? q[3] : 1]; } return null; };

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const fx = require('./vp-fixtures.cjs');
  const { decodePNG } = require('./w4-measure.cjs');

  const targets = ['#loadBtn', '#musicModeBtn', 'button.chip', '#libSearch', '#dlUrl', 'select', '.feat', '#featNav > *:nth-child(4)', '#actCalCard .ac-d[data-l="1"]'];
  const states = [['default', []], ['hc', ['high-contrast']], ['lowfx', ['low-fx']], ['hc+lowfx', ['high-contrast', 'low-fx']]];

  const measure = async (sel) => {
    await p.evaluate((s) => { const e = document.querySelector(s); if (e) e.scrollIntoView({ block: 'center', behavior: 'instant' }); }, sel);
    await p.waitForTimeout(240);
    const info = await p.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
      let gx0 = Infinity, gy0 = Infinity, gx1 = -Infinity, gy1 = -Infinity;
      for (const n of e.childNodes) { if (n.nodeType !== 3 || !n.textContent.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(n);
        for (const q of rg.getClientRects()) { if (q.width < 1) continue; gx0 = Math.min(gx0, q.left); gy0 = Math.min(gy0, q.top); gx1 = Math.max(gx1, q.right); gy1 = Math.max(gy1, q.bottom); } }
      if (!isFinite(gx0)) return null;
      return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), color: cs.color, fs: parseFloat(cs.fontSize), fw: cs.fontWeight, vh: innerHeight, bw: parseFloat(cs.borderTopWidth) || 0,
        glyphs: { x: Math.round(gx0), y: Math.round(gy0), w: Math.round(gx1 - gx0), h: Math.round(gy1 - gy0) } }; }, sel);
    if (!info || info.y < 2 || info.y + info.h > info.vh - 2 || info.glyphs.y < 1 || info.glyphs.y + info.glyphs.h > info.vh - 1) return null;
    const tr = await p.addStyleTag({ content: '*{color:transparent!important;-webkit-text-fill-color:transparent!important}' });
    await p.waitForTimeout(120);
    const img = decodePNG(await p.screenshot({ animations: 'disabled' }));
    await tr.evaluate((el) => el.remove());
    // The painted colour BEHIND THE GLYPHS, from the union of the text node's client rects. Sampling the whole box is
    // wrong on these buttons: the glass sheen covers the top of the box and made #loadBtn read 2.08:1 against a
    // highlight the label never sits on.
    const g = info.glyphs;
    const counts = {}; let mode = null, mn = 0;
    for (let y = g.y; y < Math.min(img.h - 1, g.y + g.h); y += 1) for (let x = g.x; x < Math.min(img.w - 1, g.x + g.w); x += 1) { const v = img.px(x, y); const k = v.join(','); counts[k] = (counts[k] || 0) + 1; if (counts[k] > mn) { mn = counts[k]; mode = v; } }
    const c = parseC(info.color);
    if (!c || !mode) return null;
    if (c[3] < 0.05) return { sel, gradientText: true };
    const fg = [Math.round(c[0] * c[3] + mode[0] * (1 - c[3])), Math.round(c[1] * c[3] + mode[1] * (1 - c[3])), Math.round(c[2] * c[3] + mode[2] * (1 - c[3]))];
    const large = info.fs >= 24 || (info.fs >= 18.66 && Number(info.fw) >= 700);
    return { sel, bg: mode, r: ratio(fg, mode), need: large ? 3 : 4.5, bw: info.bw };
  };

  await p.emulateMedia({ contrast: 'no-preference' });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, theme: 'light' })); });
  await p.goto(origin + '?cb=r8355', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);
  await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
  await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
  await p.waitForTimeout(1400);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); document.querySelectorAll('.sec-collapsed').forEach((s) => s.classList.remove('sec-collapsed')); });
  await p.waitForTimeout(500);

  const setState = async (classes) => {
    await p.evaluate((cs) => { const el = document.documentElement; el.classList.remove('high-contrast', 'low-fx');
      for (const c of cs) el.classList.add(c); }, classes);
    await p.waitForTimeout(320);
  };

  const grid = {};
  for (const [name, classes] of states) {
    await setState(classes);
    for (const contrast of ['no-preference', 'more']) {
      await p.emulateMedia({ contrast });
      await p.waitForTimeout(260);
      grid[name + '|' + contrast] = {};
      for (const sel of targets) { const m = await measure(sel); if (m) grid[name + '|' + contrast][sel] = m; }
    }
  }
  await p.emulateMedia({ contrast: null });

  // The "never worse under the OS setting" check runs on every target, with the tolerance DERIVED per target rather
  // than assumed: the OS block sets border-width: 2px on .btn, .chip, input, select and textarea, and a border that
  // changes width moves the glyph band by a pixel, which shifts the sampled colour slightly (4.76 -> 4.63 measured on
  // #loadBtn). A target whose border is the same in both states has no such shift, so it gets 0.05, not 0.5.
  // A target's number can only be compared across the two contrast settings if what sits behind its glyphs is the same
  // in both. Where the sampled background itself changed - the OS block repaints surfaces and thickens borders, and a
  // chip with a transparent background sits on its container's fill - the two numbers are not measuring the same thing
  // and 0.5 absorbs it. Where nothing behind the text changed, 0.05 stands, so a real regression on a fixed background
  // still trips. #loadBtn's border also changes (1px -> 2px), which is why it moved 4.76 -> 4.63 on the same fill.
  // .feat (the first chip in the band, which the app marks active) is held to its threshold but NOT to the monotonic
  // check: its painted background depends on which chip the nav has under the sample, and the same cell read 15.56:1
  // four times in a row on one page and 6.76:1, 10.22:1 and 15.70:1 in other runs of the same state - an 8.8-point
  // swing, larger than any regression this check could see there. The never-worse coverage that exclusion gives up is
  // taken by the pinned chip below it, #featNav > *:nth-child(4), which is the same element every run.
  //
  // And the fact that makes the exclusion safe rather than a gap: a chip in that band has a transparent background, so
  // its number is a property of the backdrop, not of the chip. Measured against every surface the app can put behind
  // it - light theme #ffffff 7.39:1, #f4f1ef 6.57:1, #f1f6f4 6.77:1; dark theme #1f1a1d 8.46:1, #131012 9.32:1,
  // #2a2427 7.50:1 - the worst backdrop still leaves 6.57:1 light and 7.50:1 dark, comfortably over AA. The swing is
  // the backdrop changing, not the design failing.
  const monotonicSkip = new Set(['.feat']);
  const tolFor = (on, off) => (on.bg.join(',') !== off.bg.join(',') || on.bw !== off.bw ? 0.5 : 0.05);
  const bad = [];
  const notes = [];
  for (const [name] of states) {
    const off = grid[name + '|no-preference'], on = grid[name + '|more'];
    for (const sel of Object.keys(on)) {
      const a = on[sel];
      if (a.gradientText) { console.log('  skip ' + name + ' ' + sel + ' - gradient-filled text, not measurable here'); continue; }
      const b = off[sel] && !off[sel].gradientText ? off[sel] : null;
      const tol = b ? tolFor(a, b) : 0;
      const worse = b && !monotonicSkip.has(sel) ? a.r + tol < b.r : false;
      console.log('  ' + (a.r >= a.need && !worse ? 'ok   ' : 'FAIL ') + name.padEnd(9) + ' ' + sel.padEnd(26) + ' os-more ' + a.r.toFixed(2) + (b ? ' / os-off ' + b.r.toFixed(2) + ' tol ' + tol : '') + ' need ' + a.need + (b && a.bg.join(',') !== b.bg.join(',') ? ' (bg ' + b.bg.join('/') + '->' + a.bg.join('/') + ')' : ''));
      if (a.r < a.need) bad.push(name + ' ' + sel + ' ' + a.r.toFixed(2) + ' under ' + a.need);
      else if (worse) bad.push(name + ' ' + sel + ' os-more ' + a.r.toFixed(2) + ' worse than os-off ' + b.r.toFixed(2) + ' beyond tolerance ' + tol);
      if (b && a.bg.join(',') !== b.bg.join(',')) notes.push(sel);
    }
  }
  assert.deepStrictEqual(bad, [], 'every state of the app must clear its AA threshold with the OS asking for more contrast, and must never paint worse than the same state with the feature off');

  const armTag = await p.addStyleTag({ content: '#loadBtn { background: var(--teal) !important; }' });
  await p.waitForTimeout(240);
  const armed = await measure('#loadBtn');
  await armTag.evaluate((el) => el.remove());
  assert.ok(armed && armed.r < 4.5, 'negative control: a flat teal .btn must measure under 4.5:1, got ' + (armed ? armed.r.toFixed(2) : 'nothing') + ' - if it does not, the guard cannot see the defect it exists for');
  console.log('  negative control: flat teal .btn measures ' + armed.r.toFixed(2) + ':1, below 4.5 - the guard can see it');
  console.log('PASS round 8355: four app states x two OS contrast settings, every cell at or above its threshold - ' + Object.keys(grid).map((k) => k + ' ' + Object.keys(grid[k]).filter((s) => !grid[k][s].gradientText).map((s) => grid[k][s].r.toFixed(2)).join('/')).join(' | '));
  process.exit(0);
}).catch((e) => { console.error(e && e.message); process.exit(1); });
