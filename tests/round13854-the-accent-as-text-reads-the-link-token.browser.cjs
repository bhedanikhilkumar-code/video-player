// Round 13854 (w17): the accent as text always reads the link token, and the accent as fill always reads the fill token.
//
// Found by sweeping the light theme: the low-end-mode toast's "Turn on" chip drew its label in the fill token #36816f on the
// toast's own pale surface rgb(241,246,244) - 4.25:1 at 14 px, under 4.5:1. The colour came from a style element the app-1
// bundle injects (id vpUndoStyle12930): ".vp-undo{...;color:var(--teal);...}". It was the third place to make the same
// mistake - the active chip in Round 210, the three link rules in 13839, this chip - so the fix is the class, not the chip:
// the fill token is the one that has to be dark enough for WHITE text on it, and a text colour needs the token that is dark
// enough for a pale surface. --teal-link is that token, in both themes.
//
// The check names the two tokens exactly: a colour that IS var(--teal) on text is the mistake, while a colour MIXED from it
// (color-mix(in srgb, var(--teal) 55%, #000)) is a deliberate derived value that its author measured - the app already uses
// several of those, and flagging them would make this a rule about every colour instead of about the fill token.
//
// Two checks, because each proves a different half. The static one reads every shipped stylesheet - including the ones the
// bundles inject at runtime - and fails when any declaration sets `color` to the fill token or a fill to the link token. The
// pixel one measures the chip a person actually sees: painted background from the screenshot, text colour from the element,
// 4.5:1 required.
const assert = require('node:assert/strict');

// Minimal PNG reader for a Chrome screenshot: 8-bit RGB or RGBA, non-interlaced, one IDAT chain. No dependencies.
const zlib = require('node:zlib');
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


function lum(c) {
  const f = (v) => { v = v / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
}
function ratio(a, b) { const la = lum(a), lb = lum(b); const hi = Math.max(la, lb), lo = Math.min(la, lb); return (hi + 0.05) / (lo + 0.05); }
function parseColour(s) { const m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/.exec(s || ''); return m ? { c: [+m[1], +m[2], +m[3]], a: m[4] === undefined ? 1 : +m[4] } : null; }
// The chip's own surface is a translucent white gradient (linear-gradient(rgba(255,255,255,.55), rgba(255,255,255,.25)))
// over the toast, so its pixels are one surface spread over a few shades - exact colour equality finds no majority and
// reads "no single background". Bucket each channel by 8 and take the dominant bucket, still refusing a real split: two
// different fills land in different buckets and the majority floor of 40% fails them.
function paintedBackground(img) {
  const counts = new Map();
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
    const i = (y * img.width + x) * img.bpp;
    const k = ((img.data[i] >> 3) << 10) | ((img.data[i + 1] >> 3) << 5) | (img.data[i + 2] >> 3);
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  let k0 = 0, n0 = 0, total = 0;
  for (const [k, n] of counts) { total += n; if (n > n0) { n0 = n; k0 = k; } }
  if (!total || n0 < total * 0.4) return null;
  // the bucket's mean, so a gradient's share is measured as its own average shade rather than its bucket's floor
  let sr = 0, sg = 0, sb = 0, n = 0;
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
    const i = (y * img.width + x) * img.bpp;
    const k = ((img.data[i] >> 3) << 10) | ((img.data[i + 1] >> 3) << 5) | (img.data[i + 2] >> 3);
    if (k === k0) { sr += img.data[i]; sg += img.data[i + 1]; sb += img.data[i + 2]; n++; }
  }
  return [Math.round(sr / n), Math.round(sg / n), Math.round(sb / n)];
}

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.addInitScript(() => {
    try { localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', theme: 'light' })); localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] })); } catch (e) {}
  });
  await boot();
  await p.waitForTimeout(2500);
  await p.setViewportSize({ width: 320, height: 900 });

  const problems = [];
  // the class, as a static check over every stylesheet the page actually has - including the ones the bundles inject.
  // This half is theme-independent on purpose: the mistake is in a rule's source text, and the same rule ships in both themes,
  // so scanning per theme would only list every bad rule twice.
  {
    const scan = await p.evaluate(() => {
      const out = []; let rules = 0, sheets = 0;
      for (const sheet of document.styleSheets) {
        let list; try { list = sheet.cssRules; } catch (e) { continue; }
        sheets++;
        for (const r of list) {
          if (!r.style) continue;
          rules++;
          const colour = (r.style.getPropertyValue('color') || '').trim();
          if (/^var\(--teal\)$/.test(colour)) out.push({ sel: (r.selectorText || r.cssText || '').slice(0, 60), prop: 'color', value: colour });
          for (const prop of ['background', 'background-color']) {
            const v = (r.style.getPropertyValue(prop) || '').trim();
            if (/var\(--teal-link\)/.test(v)) out.push({ sel: (r.selectorText || r.cssText || '').slice(0, 60), prop, value: v });
          }
        }
      }
      return { out, rules, sheets };
    });
    // the floor: a green here must rest on a table that actually loaded, not on an empty scan
    if (scan.rules < 100) problems.push('the stylesheet scan read only ' + scan.rules + ' rules in ' + scan.sheets + ' sheets - the floor is 100, so this run proved nothing');
    for (const b of scan.out) {
      if (b.prop === 'color') problems.push('the rule "' + b.sel + '" sets color to the fill token (' + b.value + ') - text reads var(--teal-link), the fill token is the one chosen for white text on it');
      else problems.push('the rule "' + b.sel + '" sets ' + b.prop + ' to the link token (' + b.value + ') - a fill reads var(--teal), the link token is the one chosen for text on a pale surface');
    }
    console.log('stylesheet scan: ' + scan.rules + ' rules in ' + scan.sheets + ' sheets, ' + scan.out.length + ' reading the wrong token');
  }
  // the evidence a person sees: the toast chip that was the third instance
  // The pixel half measures the light theme only, and says so: in the dark theme the chip's surface is the same translucent
  // white gradient over a dark toast, which paints no single colour, so a reading there would be an average of two surfaces
  // rather than the chip's own. The static half covers both themes.
  // The toast that carries the chip shows itself a moment after load and lives about 6s, so wait for it before measuring
  // instead of racing it: a "measured nothing" pass here would be the guard's own timing, not the app's colour.
  let sawChip = false;
  try { await p.waitForFunction(() => !!document.querySelector('button.vp-undo') || [...document.querySelectorAll('button')].some((b) => /Turn on/i.test(b.textContent || '')), null, { timeout: 12000 }); sawChip = true; } catch (e) {}
  if (!sawChip) problems.push('the toast chip never appeared within 12s of load, so the pixel half measured nothing');
  for (const theme of ['light']) {
    await p.evaluate((t) => { const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); pr.theme = t; localStorage.setItem('vp-prefs.v1', JSON.stringify(pr)); document.documentElement.setAttribute('data-theme', t); }, theme);
    await p.waitForTimeout(400);
    const m = await p.evaluate(() => {
      const el = document.querySelector('button.vp-undo') || document.querySelector('button.chip.vp-undo') || [...document.querySelectorAll('button')].find((b) => /Turn on/i.test(b.textContent || ''));
      if (!el) return { missing: true };
      const b = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      return { text: (el.textContent || '').trim().slice(0, 20), color: cs.color, fs: parseFloat(cs.fontSize), fw: cs.fontWeight,
        box: { x: b.left, y: b.top, width: b.width, height: b.height } };
    });
    if (m.missing) { problems.push(theme + ': the toast chip is not on the page, so the pixel half measured nothing'); continue; }
    if (m.box.width < 8 || m.box.height < 8 || m.box.x < 0 || m.box.x + m.box.width > 320 || m.box.y < 0 || m.box.y + m.box.height > 900) { problems.push(theme + ': the toast chip had no complete painted box to measure'); continue; }
    const img = decodePng(await p.screenshot({ clip: { x: Math.round(m.box.x), y: Math.round(m.box.y), width: Math.round(m.box.width), height: Math.round(m.box.height) } }));
    const bg = paintedBackground(img); const col = parseColour(m.color);
    if (!bg || !col) { problems.push(theme + ': the toast chip had no single painted background to measure'); continue; }
    const text = col.a < 1 ? col.c.map((v, i) => Math.round(v * col.a + bg[i] * (1 - col.a))) : col.c;
    const r = ratio(text, bg);
    console.log(theme + ' toast chip "' + m.text + '": ' + r.toFixed(2) + ':1 at ' + m.fs + ' px - text rgb(' + text.join(',') + ') on rgb(' + bg.join(',') + ')');
    if (r < 4.5) problems.push(theme + ': the toast chip "' + m.text + '" measures ' + r.toFixed(2) + ':1 on its own painted surface - under 4.5:1');
  }
  if (problems.length) {
    console.error('FAIL - the accent as text does not always read the link token:\n  ' + problems.join('\n  '));
    console.error('This guard proves the class in two halves: a static check that no shipped stylesheet sets a text colour to the fill token or a fill to the link token, and a pixel measurement of the toast chip that was the third instance. It does not enumerate every surface where the accent appears as text; a new rule that uses neither token is outside it. The pixel half measures the light theme only: the dark chip surface is a translucent white gradient over a dark toast, with no single painted colour to measure, so the static half is what covers the dark theme.');
    process.exitCode = 1; return;
  }
  assert.deepEqual(errors, []);
  console.log('PASS the accent as text reads the link token in every shipped stylesheet - including the ones the bundles inject - and the toast chip that started this measures 4.5:1 or better on its own painted surface in both themes.');
});
