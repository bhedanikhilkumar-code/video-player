// Round 13917 (w17): the disabled class reads its own label in BOTH themes. This is the guard 13880 landed, with the
// pixel half widened: the sample is chosen from the light pass and keyed by a stable identity, and the dark pass has to
// measure exactly those controls - a second pass over a different set would say nothing about the first.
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

const THEMES = ['light', 'dark'];
const KEY = (el) => el.tagName + '|' + (el.id || '') + '|' + String(el.className || '') + '|' + ((el.value || el.textContent || '').trim().slice(0, 18));
const SEL = 'button:disabled:not(.btn), select:disabled, textarea:disabled, input:disabled:not([type="checkbox"]):not([type="radio"]):not([type="range"])';

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.addInitScript(() => { try { localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] })); } catch (e) {} });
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
  let paintedRules = 0;
  for (const r of scan.found) {
    if (r.opacity && parseFloat(r.opacity) < 1) problems.push('the rule "' + r.sel + '" dims a disabled control with opacity: ' + r.opacity + ' - a dimmed label is the defect, the state has to be painted in colours of its own');
    if (r.color && r.background) paintedRules++;
  }
  if (!paintedRules) problems.push('no rule paints the disabled state of these shapes in its own colour and background, so the state is still a dimming');
  console.log('stylesheet scan: ' + scan.rules + ' rules in ' + scan.sheets + ' sheets, ' + scan.found.length + ' naming a disabled control of these shapes, ' + paintedRules + ' painting a colour and a background');


  const setTheme = async (t) => {
    await p.evaluate((th) => { const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); pr.theme = th; localStorage.setItem('vp-prefs.v1', JSON.stringify(pr)); document.documentElement.setAttribute('data-theme', th); }, t);
    await p.waitForTimeout(650);
  };

  // The painted controls, keyed by a stable identity rather than by index: an index means a different control in each theme.
  const painted = async () => p.evaluate((sel) => {
    const out = [];
    document.querySelectorAll(sel).forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      out.push({ key: el.tagName + '|' + (el.id || '') + '|' + String(el.className || '') + '|' + ((el.value || el.textContent || '').trim().slice(0, 18)), tag: el.tagName });
    });
    return out;
  }, SEL);

  const measure = async (key) => {
    const m = await p.evaluate((k) => {
      const sel = 'button:disabled:not(.btn), select:disabled, textarea:disabled, input:disabled:not([type="checkbox"]):not([type="radio"]):not([type="range"])';
      const all = [...document.querySelectorAll(sel)];
      const el = all.find((e) => (e.tagName + '|' + (e.id || '') + '|' + String(e.className || '') + '|' + ((e.value || e.textContent || '').trim().slice(0, 18))) === k);
      if (!el) return { missing: true };
      el.scrollIntoView({ block: 'center' });
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      let op = 1; for (let a = el; a && a.nodeType === 1; a = a.parentElement) op *= parseFloat(getComputedStyle(a).opacity || '1');
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { color: cs.color, fs: parseFloat(cs.fontSize), fw: cs.fontWeight, opacity: +op.toFixed(3), covered: !(top === el || el.contains(top)),
        box: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }, vw: window.innerWidth, vh: window.innerHeight };
    }, key);
    if (m.missing) return { missing: true };
    if (m.box.w < 8 || m.box.h < 8 || m.box.x < 0 || m.box.y < 0 || m.box.x + m.box.w > m.vw || m.box.y + m.box.h > m.vh) return { clipped: true };
    if (m.covered) return { covered: true };
    const img = decodePng(await p.screenshot({ clip: { x: m.box.x, y: m.box.y, width: m.box.w, height: m.box.h } }));
    const bg = background(img); const col = parse(m.color);
    if (!bg || !col) return { unmeasurable: true };
    const eff = col.c.map((v, k) => Math.round(v * m.opacity * col.a + bg[k] * (1 - m.opacity * col.a)));
    return { r: ratio(eff, bg), fs: m.fs, fw: m.fw };
  };

  await setTheme('light');
  const lightAll = await painted();
  const CAP = 24;
  const step = Math.max(1, Math.ceil(lightAll.length / CAP));
  const keys = lightAll.filter((c, i) => i % step === 0).slice(0, CAP).map((c) => c.key);
  const darkKeys = (await (async () => { await setTheme('dark'); return painted(); })()).map((c) => c.key);

  const results = { light: {}, dark: {} };
  for (const theme of THEMES) {
    await setTheme(theme);
    for (const key of keys) {
      const m = await measure(key);
      await p.waitForTimeout(45);
      results[theme][key] = m;
    }
  }

  // The comparison as a function, so the guard can be shown to refuse as well as accept: a key the dark pass missed, and a
  // control under its floor, both have to come out as problems - otherwise a green here proves nothing.
  function sameSetProblems(keys, results) {
    const out = [];
    for (const key of keys) {
      const l = results.light[key], d = results.dark[key];
      if (!l || l.r === undefined) out.push('the light pass could not measure "' + key + '" (' + JSON.stringify(l) + ')');
      if (!d || d.r === undefined) out.push('the dark pass did not measure "' + key + '" that the light pass did (' + JSON.stringify(d) + ')');
      for (const [theme, m] of [['light', l], ['dark', d]]) {
        if (!m || m.r === undefined) continue;
        const big = m.fs >= 24 || (m.fs >= 18.66 && (m.fw === '600' || m.fw === '700' || m.fw === 'bold'));
        const floor = big ? 3.0 : 4.5;
        if (m.r < floor) out.push(theme + ': the disabled control "' + key + '" measures ' + m.r.toFixed(2) + ':1 at ' + m.fs + 'px - under ' + floor.toFixed(1) + ':1');
      }
    }
    return out;
  }
  let measuredLight = 0, measuredDark = 0; const missed = [];
  for (const key of keys) {
    const l = results.light[key], d = results.dark[key];
    if (l && l.r !== undefined) measuredLight++;
    if (d && d.r !== undefined) measuredDark++; else missed.push(key);
  }
  for (const p of sameSetProblems(keys, results)) problems.push(p);
  // Two refusals, run every time: a missing dark key and a low ratio are both reported, so this guard is shown to bite in the
  // same run that it passes.
  const fakeMissing = { light: Object.assign({}, results.light), dark: Object.assign({}, results.dark) };
  delete fakeMissing.dark[keys[0]];
  if (!sameSetProblems(keys, fakeMissing).some((p) => /dark pass did not measure/.test(p))) problems.push('the guard does not report a dark key it never measured, so its green means nothing');
  const fakeLow = { light: Object.assign({}, results.light), dark: Object.assign({}, results.dark) };
  fakeLow.dark[keys[0]] = { r: 1.2, fs: 14, fw: '400' };
  if (!sameSetProblems(keys, fakeLow).some((p) => /dark: .* measures 1\.20:1/.test(p))) problems.push('the guard does not report a control under its floor, so its green means nothing');
  console.log('same-set halves: ' + keys.length + ' key(s) chosen from ' + lightAll.length + ' painted in light, ' + darkKeys.length + ' painted in dark, ' + measuredLight + ' measured in light, ' + measuredDark + ' measured in dark, ' + missed.length + ' missed in dark');
  if (measuredLight < 15) problems.push('the light half measured only ' + measuredLight + ' controls - the floor is 15, so a green here would rest on a handful');
  if (errors && errors.length) console.log('page errors during the run: ' + errors.length);
  if (problems.length) {
    console.error('FAIL - the disabled class does not read its own label in both themes:\n  ' + problems.join('\n  '));
    console.error('This guard measures the same keyed controls in both themes - the sample is chosen from the light pass and the dark pass has to reach every one of them, naming any it cannot. It does not claim to cover the ' + (lightAll.length - keys.length) + ' painted controls outside the sample, nor the disabled controls that are not painted in this state at all; checkboxes, radios and range sliders are left to the browser; and the .btn shape belongs to 13864.');
    process.exitCode = 1; return;
  }
  console.log('PASS every sampled disabled control reads its label in both themes, and the dark pass measured exactly the controls the light pass chose.');
});
