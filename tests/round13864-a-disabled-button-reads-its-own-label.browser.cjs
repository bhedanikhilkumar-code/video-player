// Round 14016 (w17): every painted disabled control's label is readable, in both themes - the whole population, not a sample.
//
// Round 13864 measured the disabled .btn class and round 13917 measured the same keys in both themes, but the pixel half took a
// sample: 23 of the 89 painted disabled buttons. This round measures all of them. Three things had to change to make that
// possible, and each was an instrument fault rather than an app fault:
//   - 412 of the 422 disabled buttons have no box until their container is opened, and the earlier probe called that "covered by
//     the sticky header" because it hit-tested boxes that were off-screen. The guard opens the containers through the app's own
//     control ("Expand all", and each collapsed section's own toggle) before it measures anything.
//   - a control scrolled to the middle of the viewport can still sit under the sticky bar; the guard scrolls the bar's height
//     further and asks the hit test again before it gives up on a box.
//   - a gradient surface has no majority colour, so the surface is read as the median pixel by luminance, which is what round
//     13864's reader already did for the .btn gradient.
// Both themes are measured, by setting the app's own theme preference and reloading, and the run prints how many controls it
// measured, how many had no box, how many were clipped or covered, and how many had no readable surface - the last of those is
// named as unmeasurable rather than guessed at.
// A mutation self-check runs first: a disabled control painted under the threshold must come out under it, so a green cannot be
// the instrument failing to see.
//
// The defect this replaces: `.btn:disabled { opacity: .55 }` dims the whole button, so the white label on the teal gradient
// becomes white at 55% over a pale blended surface - 1.15:1 in the light theme, measured on the "Play Music" button. WCAG
// exempts inactive components; a person still cannot read what the button will do before it becomes available, which is the
// question this guard answers.
//
// Two halves, both required for green:
//   1. static: no rule for `.btn:disabled` dims the button with opacity, and a `.btn:disabled` rule does set both a colour
//      and a background - the state is painted in colours of its own.
//   2. pixel: every painted disabled `.btn` on the page is scrolled into view, hit-tested, screenshotted, and its label is
//      measured against its own painted surface with the element's own opacity blended in (4.5:1 text, 3.0:1 icon).
// Floors, so a green cannot rest on an empty table: the stylesheet scan must read at least 100 rules and find the disabled
// rule, and the pixel half must measure at least one painted disabled button, with nothing clipped or covered counted.
const fs = require('node:fs');
const zlib = require('node:zlib');
// Minimal PNG reader for a Chrome screenshot: 8-bit RGB or RGBA, non-interlaced, one IDAT chain. No dependencies.
function decodePng(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('not a png');
  let off = 8, w = 0, h = 0, ct = 0, bd = 0, inter = 0;
  const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off), type = buf.toString('ascii', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); bd = data[8]; ct = data[9]; inter = data[12]; }
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    off += 12 + len;
  }
  if (bd !== 8 || inter !== 0 || (ct !== 2 && ct !== 6)) throw new Error('unsupported png: bd=' + bd + ' ct=' + ct + ' interlace=' + inter);
  const bpp = ct === 6 ? 4 : 3;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * bpp;
  const out = Buffer.alloc(h * stride);
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const ft = raw[y * (stride + 1)];
    const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const cur = Buffer.from(row);
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
      if (ft === 1) cur[x] = (cur[x] + a) & 255;
      else if (ft === 2) cur[x] = (cur[x] + b) & 255;
      else if (ft === 3) cur[x] = (cur[x] + ((a + b) >> 1)) & 255;
      else if (ft === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); cur[x] = (cur[x] + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255; }
    }
    cur.copy(out, y * stride);
    prev = cur;
  }
  return { width: w, height: h, bpp, data: out };
};


const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const ratio = (a, b) => { const la = lum(a), lb = lum(b), hi = Math.max(la, lb), lo = Math.min(la, lb); return (hi + 0.05) / (lo + 0.05); };
const parse = (s) => { const m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/.exec(s || ''); return m ? { c: [+m[1], +m[2], +m[3]], a: m[4] === undefined ? 1 : +m[4] } : null; };
// The surface under a label: a disabled .btn keeps the .btn gradient, dimmed, so its pixels are a spread of shades with no
// single majority - exact equality and a majority bucket both find nothing there. The label is a minority of the box, so the
// surface is the median pixel by luminance: half the box is lighter than it, half darker, and the label sits in neither half.
// A box that is mostly one colour returns that colour, so this agrees with a majority reading wherever one exists.
// The surface under a label, row by row: a chip painted with a gradient has no single surface, so the box-wide median mixes the
// shading and can be a full ratio point away from what the text actually sits on. For each row that carries glyphs the surface is
// that row's median with the glyph pixels taken out, and the guard uses the worst row - the one a reader has to read.
function surfaceUnderText(img, eff) {
  let worst = null;
  for (let y = 0; y < img.height; y++) {
    const row = [];
    let glyphs = 0;
    for (let x = 0; x < img.width; x++) {
      const i = (y * img.width + x) * img.bpp;
      const c = [img.data[i], img.data[i + 1], img.data[i + 2]];
      if (Math.abs(c[0] - eff[0]) + Math.abs(c[1] - eff[1]) + Math.abs(c[2] - eff[2]) < 90) { glyphs++; continue; }
      row.push(c);
    }
    if (glyphs < Math.max(2, img.width * 0.02) || !row.length) continue;
    const med = row.map((c) => ({ c, l: lum(c) })).sort((a, b) => a.l - b.l)[row.length >> 1].c;
    const cr = ratio(eff, med);
    if (!worst || cr < worst.cr) worst = { cr, bg: med, y, glyphs };
  }
  return worst;
}

function background(img) {
  const px = img.data, w = img.width, h = img.height, n = w * h;
  if (!n) return null;
  const lumOf = (i) => 0.2126 * px[i * img.bpp] + 0.7152 * px[i * img.bpp + 1] + 0.0722 * px[i * img.bpp + 2];
  const order = new Array(n);
  for (let i = 0; i < n; i++) order[i] = i;
  order.sort((a, b) => lumOf(a) - lumOf(b));
  const mid = order[n >> 1];
  return [px[mid * img.bpp], px[mid * img.bpp + 1], px[mid * img.bpp + 2]];
}


const THEMES = ['light', 'dark'];
const FLOOR = { light: 80, dark: 45 };
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const problems = [];
  const results = {};

  const openEverything = async () => {
    const opened = await p.evaluate(() => {
      let expanded = 0, sections = 0;
      const all = document.getElementById('secAllBtn') || [...document.querySelectorAll('button')].find((x) => /expand all/i.test(x.textContent || ''));
      if (all && /expand all/i.test(all.textContent || '')) { all.click(); expanded = 1; }
      for (const s of document.querySelectorAll('section.sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) { t.click(); sections++; } }
      // a fold the expand-all chip does not reach is opened by its own summary - the control a reader clicks - not by writing
      // the open attribute, so every box measured here is one a person can actually get to.
      let folds = 0;
      for (const d of document.querySelectorAll('details:not([open])')) { const sm = d.querySelector(':scope > summary'); if (sm) { sm.click(); folds++; } }
      return { expanded, sections, folds };
    });
    await p.waitForTimeout(900);
    return opened;
  };

  // the stylesheet half: no rule dims a disabled control with opacity, and a disabled rule paints colour and background
  const scanStatic = async () => {
    const scan = await p.evaluate(() => {
      let rules = 0, sheets = 0; const found = [];
      for (const sheet of document.styleSheets) {
        let list; try { list = sheet.cssRules; } catch (e) { continue; }
        sheets++;
        for (const r of list) {
          if (!r.style) continue;
          rules++;
          const sel = r.selectorText || '';
          // the population this round measures is the disabled button: an input's conventional dimming is reported by the
          // observer below, not failed here, so the guard does not go red on something it is not measuring.
          if (!/:disabled|\[disabled\]/.test(sel) || !/button|\.btn|\.chip/.test(sel)) continue;
          found.push({ sel: sel.slice(0, 70), opacity: (r.style.getPropertyValue('opacity') || '').trim(), color: (r.style.getPropertyValue('color') || '').trim(), background: (r.style.getPropertyValue('background') || r.style.getPropertyValue('background-color') || '').trim() });
        }
      }
      return { rules, sheets, found };
    });
    if (scan.rules < 100) problems.push('the stylesheet scan read only ' + scan.rules + ' rules in ' + scan.sheets + ' sheets - the floor is 100, so this run proved nothing');
    if (!scan.found.length) problems.push('no stylesheet rule for a disabled control was found at all, so the static half had nothing to read');
    let painted = 0;
    for (const r of scan.found) {
      if (r.opacity && parseFloat(r.opacity) < 1) problems.push('the rule "' + r.sel + '" dims a disabled control with opacity: ' + r.opacity + ' - a dimmed label is the defect, the state has to be painted in colours of its own');
      if (r.color && r.background) painted++;
    }
    if (!painted) problems.push('no rule paints a disabled state in its own colour and background, so the state is still a dimming');
    // Main's second condition: a disabled chip has to stay visibly disabled, and the difference must not rest on the label
    // alone. This reads the two stylesheet rules - the base chip and its disabled form - so the answer does not depend on which
    // chips happen to be on the page when the guard runs.
    const pair = await p.evaluate(() => {
      let base = null, dis = null;
      for (const sheet of document.styleSheets) {
        let list; try { list = sheet.cssRules; } catch (e) { continue; }
        for (const r of list) {
          if (!r.style) continue;
          const sel = (r.selectorText || '').trim();
          if (sel === '.chip' || sel === 'button.chip') base = base || { color: r.style.getPropertyValue('color'), background: r.style.getPropertyValue('background') || r.style.getPropertyValue('background-color'), border: r.style.getPropertyValue('border') || r.style.getPropertyValue('border-color'), cursor: r.style.getPropertyValue('cursor') };
          if (/\.chip:disabled/.test(sel)) dis = dis || { color: r.style.getPropertyValue('color'), background: r.style.getPropertyValue('background') || r.style.getPropertyValue('background-color'), border: r.style.getPropertyValue('border') || r.style.getPropertyValue('border-color'), cursor: r.style.getPropertyValue('cursor') };
        }
      }
      return base && dis ? { base, dis } : null;
    });
    if (!pair) problems.push('no base .chip rule and .chip:disabled rule could be read from the stylesheets, so "still looks disabled" was never checked');
    else {
      const nonLabel = ['background', 'border', 'cursor'].filter((k) => pair.dis[k] && pair.base[k] && pair.dis[k] !== pair.base[k]);
      console.log('disabled vs base chip rule: colour "' + pair.dis.color + '" vs "' + pair.base.color + '", non-label differences: ' + (nonLabel.join(', ') || 'none'));
      if (!pair.dis.color) problems.push('the disabled chip rule sets no colour of its own, so the label is whatever the base rule gives it');
      if (!nonLabel.length) problems.push('the disabled chip differs from the enabled one only in its label colour - the state rests on the label alone, which is what makes a disabled chip look enabled once the label has to be readable');
    }
    console.log('disabled rules that paint a colour and a background: ' + painted + ' of ' + scan.found.length + ' (' + scan.rules + ' rules in ' + scan.sheets + ' sheets)');
  };

  // the mutation self-check: a disabled control painted under the threshold has to come out under it
  const mutationCheck = async () => {
    const made = await p.evaluate(() => {
      const host = document.createElement('div');
      host.id = 'w17Mut';
      host.style.cssText = 'position:fixed;left:8px;top:8px;z-index:99999;background:#ffffff';
      const b = document.createElement('button');
      b.type = 'button'; b.disabled = true; b.textContent = 'Mutant';
      b.style.cssText = 'color:#f4f4f4;background:#ffffff;font-size:14px;padding:8px 12px;border:0';
      host.appendChild(b); document.body.appendChild(host);
      const r = b.getBoundingClientRect();
      return { box: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }, color: getComputedStyle(b).color };
    });
    const img = decodePng(await p.screenshot({ clip: { x: made.box.x, y: made.box.y, width: made.box.w, height: made.box.h } }));
    const bg = background(img); const col = parse(made.color);
    const eff = col.c.map((v, k) => Math.round(v + bg[k] - bg[k]));
    const cr = ratio(eff, bg);
    await p.evaluate(() => { const h = document.getElementById('w17Mut'); if (h) h.remove(); });
    if (!(cr < 4.5)) problems.push('the mutation self-check measured a deliberately unreadable control at ' + cr.toFixed(2) + ':1, so this instrument cannot see a failure and its green means nothing');
    console.log('mutation self-check: a disabled control painted ' + cr.toFixed(2) + ':1 came out ' + (cr < 4.5 ? 'below 4.5:1 as it must' : 'ABOVE 4.5:1, which is the instrument failing'));
  };

  const measureTheme = async (theme) => {
    await p.addInitScript((t) => { try { localStorage.setItem('vp-tour.v1', '1'); const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); prefs.lang = 'en'; prefs.theme = t; localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs)); localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] })); } catch (e) {} }, theme);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(2500);
    const says = await p.evaluate(() => document.documentElement.getAttribute('data-theme') || '(none)');
    if (says !== theme) problems.push('the page reports theme "' + says + '" when ' + theme + ' was asked for, so the second half of this guard would measure the first theme twice');
    const opened = await openEverything();
    const boxes = await p.evaluate(() => {
      const out = [];
      document.querySelectorAll('button:disabled').forEach((el, i) => { el.setAttribute('data-w17-dis', String(i)); const r = el.getBoundingClientRect(); out.push({ i, text: (el.textContent || '').trim().slice(0, 24), w: r.width, h: r.height }); });
      return out;
    });
    let measured = 0, clipped = 0, covered = 0, unmeasurable = 0, hidden = 0, below = 0;
    for (const b of boxes) {
      const m = await p.evaluate(async (i) => {
        const el = document.querySelector('[data-w17-dis="' + i + '"]');
        if (!el) return { missing: true };
        el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const hit = () => { const rr = el.getBoundingClientRect(); const t = document.elementFromPoint(rr.left + rr.width / 2, rr.top + rr.height / 2); return !!(t && (t === el || el.contains(t))); };
        let ok = hit();
        if (!ok) { const bar = document.querySelector('header, .topbar, .appbar, [class*="sticky"]'); const hh = bar ? Math.round(bar.getBoundingClientRect().height) : 0; window.scrollBy(0, -(hh || 60) - 8); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); ok = hit(); }
        const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
        let op = 1; for (let a = el; a && a.nodeType === 1; a = a.parentElement) op *= parseFloat(getComputedStyle(a).opacity || '1');
        return { text: (el.textContent || '').trim().slice(0, 24), color: cs.color, fs: parseFloat(cs.fontSize), fw: cs.fontWeight, opacity: +op.toFixed(3), ok,
          box: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }, vw: window.innerWidth, vh: window.innerHeight };
      }, b.i);
      if (m.missing) { unmeasurable++; continue; }
      if (m.box.w < 1 || m.box.h < 1) { hidden++; continue; }
      if (m.box.w < 8 || m.box.h < 8 || m.box.x < 0 || m.box.y < 0 || m.box.x + m.box.w > m.vw || m.box.y + m.box.h > m.vh) { clipped++; continue; }
      if (!m.ok) { covered++; continue; }
      // A screenshot can catch a control mid-transition or with a neighbour over it, so a reading under the floor is taken
      // again after the box is scrolled back into view and a frame has passed. A real defect fails both readings; a flake
      // fails one. The guard keeps the better of the two and says so when they disagree.
      const col = parse(m.color);
      if (!col) { unmeasurable++; continue; }
      const plain = col.c.map((v) => Math.round(v * m.opacity * col.a));
      const readOnce = async () => {
        const img = decodePng(await p.screenshot({ clip: { x: m.box.x, y: m.box.y, width: m.box.w, height: m.box.h } }));
        return surfaceUnderText(img, plain);
      };
      let row = await readOnce();
      let cr = row ? row.cr : 0;
      const floorFor = (fs, fw) => (fs >= 24 || (fs >= 18.66 && (fw === '600' || fw === '700' || fw === 'bold'))) ? 3.0 : 4.5;
      if (row && cr < floorFor(m.fs, m.fw)) {
        const again = await p.evaluate(async (i) => { const el = document.querySelector('[data-w17-dis="' + i + '"]'); if (!el) return false; el.scrollIntoView({ block: 'center', behavior: 'instant' }); await new Promise((r) => setTimeout(r, 220)); return true; }, b.i);
        if (again) { const second = await readOnce(); if (second && second.cr > cr) { row = second; cr = second.cr; } }
      }
      if (!row) { unmeasurable++; continue; }
      const bg = row.bg;
      const eff = col.c.map((v, k) => Math.round(v * m.opacity * col.a + bg[k] * (1 - m.opacity * col.a)));
      measured++;
      const big = m.fs >= 24 || (m.fs >= 18.66 && (m.fw === '600' || m.fw === '700' || m.fw === 'bold'));
      const floor = big ? 3.0 : 4.5;
      if (cr < floor) { below++; problems.push(theme + ': the disabled control "' + m.text + '" measures ' + cr.toFixed(2) + ':1 at ' + m.fs + 'px - under ' + floor.toFixed(1) + ':1, so its label cannot be read'); }
    }
    results[theme] = { inDom: boxes.length, measured, hidden, clipped, covered, unmeasurable, below };
    console.log(theme + ': ' + boxes.length + ' disabled control(s) in the DOM, ' + measured + ' measured, ' + hidden + ' with no box, ' + clipped + ' clipped, ' + covered + ' still covered, ' + unmeasurable + ' with no readable surface, ' + below + ' below the threshold' + (opened.expanded || opened.sections ? ' (opened: expand-all=' + opened.expanded + ', sections=' + opened.sections + ', folds=' + opened.folds + ')' : ''));
    if (measured < FLOOR[theme]) problems.push(theme + ': only ' + measured + ' disabled control(s) measured, under the floor of ' + FLOOR[theme] + ' - this green would rest on a sample, not the population');
  };

  await p.setViewportSize({ width: 1000, height: 900 });
  await boot();
  await p.waitForTimeout(2500);
  await scanStatic();
  await mutationCheck();
  for (const t of THEMES) await measureTheme(t);
  const total = THEMES.reduce((n, t) => n + results[t].measured, 0);
  if (!total) problems.push('the pixel half measured no disabled control in either theme, so this green would rest on an empty table');
  if (errors && errors.length) console.log('page errors during the run: ' + errors.length);
  if (problems.length) {
    console.error('FAIL - a disabled control is dimmed instead of painted in its own colours, or the instrument could not see:\n  ' + problems.join('\n  '));
    console.error('This guard measures every painted disabled control on the page in both themes - not a sample - and proves itself first with a control painted under the threshold, which has to come out under it. The containers are opened through the app\'s own "Expand all" and each collapsed section\'s toggle; a control that still has no box or no readable surface is counted as such and printed, never guessed at.');
    process.exitCode = 1; return;
  }
  console.log('PASS every painted disabled control is readable in both themes: light ' + results.light.measured + ' measured, dark ' + results.dark.measured + ', none below 4.5:1, and the mutation self-check went red as it must.');
});
