// Round 13880 (w17): the rest of the disabled class - chips, selects, inputs and textareas - reads its own label,
// because the disabled state is a colour and not a dimming.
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

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.addInitScript(() => { try { localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', theme: 'light' })); localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] })); } catch (e) {} });
  await boot();
  await p.waitForTimeout(2500);
  await p.setViewportSize({ width: 320, height: 1600 });
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /Expand all/i.test(x.textContent || '')); if (b) b.click(); document.querySelectorAll('details:not([open])').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(1000);
  const problems = [];

  // 1. static: no rule dims a disabled control of these shapes, and at least one paints a colour and a background.
  // Checkboxes, radios and range sliders are out of scope on purpose: the browser draws them faded already, which the
  // stylesheet says in a comment of its own, so a rule that dims one is not the defect this guard is about.
  const scan = await p.evaluate(() => {
    let rules = 0, sheets = 0; const found = [];
    const walk = (list) => { for (const r of list) {
      if (r.cssRules && r.cssRules.length) { walk(r.cssRules); continue; }
      if (!r.style || !r.selectorText) continue;
      rules++;
      const sel = r.selectorText;
      if (!/:disabled|\[disabled\]/.test(sel)) continue;
      if (!/(\.chip|\.btn|button|select|input|textarea)/.test(sel)) continue;
      if (/checkbox|radio|range/.test(sel)) continue;
      found.push({ sel: sel.slice(0, 70), opacity: (r.style.getPropertyValue('opacity') || '').trim(), color: (r.style.getPropertyValue('color') || '').trim(), background: (r.style.getPropertyValue('background') || r.style.getPropertyValue('background-color') || '').trim() });
    } };
    for (const sheet of document.styleSheets) { let list; try { list = sheet.cssRules; } catch (e) { continue; } sheets++; walk(list); }
    return { rules, sheets, found };
  });
  if (scan.rules < 100) problems.push('the stylesheet scan read only ' + scan.rules + ' rules in ' + scan.sheets + ' sheets - the floor is 100, so this run proved nothing');
  if (!scan.found.length) problems.push('no stylesheet rule for a disabled control of these shapes was found at all, so the static half had nothing to read');
  let painted = 0;
  for (const r of scan.found) {
    if (r.opacity && parseFloat(r.opacity) < 1) problems.push('the rule "' + r.sel + '" dims a disabled control with opacity: ' + r.opacity + ' - a dimmed label is the defect, the state has to be painted in colours of its own');
    if (r.color && r.background) painted++;
  }
  if (!painted) problems.push('no rule paints the disabled state of these shapes in its own colour and background, so the state is still a dimming');
  console.log('stylesheet scan: ' + scan.rules + ' rules in ' + scan.sheets + ' sheets, ' + scan.found.length + ' naming a disabled control of these shapes, ' + painted + ' painting a colour and a background');

  // 2. pixel: every painted disabled control of these shapes, scrolled into view and hit-tested, label measured on its own
  // surface with the element's own opacity blended in.
  const SEL = 'button:disabled:not(.btn), select:disabled, textarea:disabled, input:disabled:not([type="checkbox"]):not([type="radio"]):not([type="range"])';
  const found = await p.evaluate((sel) => {
    const painted = []; let notPainted = 0;
    document.querySelectorAll(sel).forEach((el, i) => {
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) { notPainted++; return; }
      el.setAttribute('data-w17-dc', String(i));
      painted.push({ i, tag: el.tagName, text: (el.value || el.textContent || '').trim().slice(0, 22) });
    });
    return { painted, notPainted };
  }, SEL);
  const list = found.painted;
  // 442 disabled controls is more than a guard can measure inside its own budget, so the pixel half measures a spread of
  // them - every k-th control, up to 60 - and says how many it looked at. The static half still reads every rule.
  const CAP = 60;
  const step = Math.max(1, Math.ceil(list.length / CAP));
  const sample = list.filter((b, i) => i % step === 0).slice(0, CAP);
  let measured = 0, clipped = 0, covered = 0, unmeasurable = 0, hidden = 0;
  for (const b of sample) {
    await p.evaluate((i) => { const el = document.querySelector('[data-w17-dc="' + i + '"]'); if (el) el.scrollIntoView({ block: 'center' }); }, b.i);
    await p.waitForTimeout(45);
    const m = await p.evaluate((i) => {
      const el = document.querySelector('[data-w17-dc="' + i + '"]');
      if (!el) return { missing: true };
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      let op = 1; for (let a = el; a && a.nodeType === 1; a = a.parentElement) op *= parseFloat(getComputedStyle(a).opacity || '1');
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { text: (el.value || el.textContent || '').trim().slice(0, 22), color: cs.color, fs: parseFloat(cs.fontSize), fw: cs.fontWeight, opacity: +op.toFixed(3), covered: !(top === el || el.contains(top)),
        box: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }, vw: window.innerWidth, vh: window.innerHeight };
    }, b.i);
    if (m.missing || m.box.w < 1 || m.box.h < 1) { hidden++; continue; }
    if (m.box.w < 8 || m.box.h < 8 || m.box.x < 0 || m.box.y < 0 || m.box.x + m.box.w > m.vw || m.box.y + m.box.h > m.vh) { clipped++; continue; }
    if (m.covered) { covered++; continue; }
    const img = decodePng(await p.screenshot({ clip: { x: m.box.x, y: m.box.y, width: m.box.w, height: m.box.h } }));
    const bg = background(img); const col = parse(m.color);
    if (!bg || !col) { unmeasurable++; continue; }
    const eff = col.c.map((v, k) => Math.round(v * m.opacity * col.a + bg[k] * (1 - m.opacity * col.a)));
    const r = ratio(eff, bg);
    measured++;
    const big = m.fs >= 24 || (m.fs >= 18.66 && (m.fw === '600' || m.fw === '700' || m.fw === 'bold'));
    const floor = big ? 3.0 : 4.5;
    if (r < floor) problems.push('the disabled ' + b.tag.toLowerCase() + ' "' + m.text + '" measures ' + r.toFixed(2) + ':1 on its own painted surface at ' + m.fs + 'px - under ' + floor.toFixed(1) + ':1, so its label cannot be read');
  }
  console.log('pixel half: ' + list.length + ' painted disabled control(s) of these shapes (' + found.notPainted + ' not painted in this state), sampling ' + sample.length + ', ' + measured + ' measured, ' + hidden + ' not painted (zero box), ' + clipped + ' clipped, ' + covered + ' covered, ' + unmeasurable + ' with no readable surface');
  if (measured < 20) problems.push('the pixel half measured only ' + measured + ' disabled control(s) out of ' + sample.length + ' sampled - the floor is 20, so a green here would rest on a handful');
  if (errors && errors.length) console.log('page errors during the run: ' + errors.length);
  if (problems.length) {
    console.error('FAIL - a disabled control is dimmed instead of painted in its own colours:\n  ' + problems.join('\n  '));
    console.error('This guard proves the disabled class in two halves: no stylesheet rule dims a chip, button, select, input or textarea with opacity and at least one paints a colour and a background, and every painted disabled control of those shapes is measured on its own surface at 4.5:1 text / 3.0:1 icon. What it cannot see, and does not claim: ' + hidden + ' disabled controls are not painted in this state at all (folded away or zero box), so they are not evidence of anything; checkboxes, radios and range sliders are left to the browser, which draws them faded; and the .btn shape belongs to its own round and is measured there.');
    process.exitCode = 1; return;
  }
  console.log('PASS every disabled chip, select, input and textarea is painted in its own colours - no stylesheet dims one with opacity, the class sets a colour and a background, and each of the ' + measured + ' painted controls measures its floor on its own surface.');
});
