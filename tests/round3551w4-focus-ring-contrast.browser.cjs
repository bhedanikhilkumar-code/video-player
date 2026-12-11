/* Round 3551: a guard for focus appearance (WCAG 2.4.11, new in 2.2). A focus ring that exists
   but sits at 1.5:1 against what is behind it is not a focus indicator. Nothing in the suite
   measured the ring's contrast, so a palette change could quietly leave keyboard users with a
   ring they cannot see. Measured from painted pixels, not from computed styles. */
const fx = require('./vp-fixtures.cjs');
const zlib = require('zlib');
function decodePNG(buf) {
  let pos = 8, w = 0, h = 0, ct = 0; const idat = [];
  while (pos < buf.length) { const len = buf.readUInt32BE(pos); const type = buf.toString('ascii', pos + 4, pos + 8); const data = buf.slice(pos + 8, pos + 8 + len); if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); ct = data[9]; } else if (type === 'IDAT') { idat.push(data); } else if (type === 'IEND') break; pos += 12 + len; }
  const raw = zlib.inflateSync(Buffer.concat(idat)); const ch = ct === 6 ? 4 : ct === 2 ? 3 : 1, stride = w * ch;
  const out = Buffer.alloc(h * stride); let prev = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) { const ft = raw[y * (stride + 1)]; const line = raw.slice(y * (stride + 1) + 1, (y + 1) * (stride + 1)); const cur = Buffer.alloc(stride); for (let x = 0; x < stride; x++) { const a = x >= ch ? cur[x - ch] : 0, b = prev[x], c = x >= ch ? prev[x - ch] : 0, v = line[x]; let val; switch (ft) { case 0: val = v; break; case 1: val = v + a; break; case 2: val = v + b; break; case 3: val = v + ((a + b) >> 1); break; case 4: { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); val = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); break; } default: val = v; } cur[x] = val & 255; } cur.copy(out, y * stride); prev = cur; }
  return { w, h, ch, data: out };
}
const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.goto('http://localhost:8538/?cb=ring3551', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(800);
  await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
  await p.waitForTimeout(1700);
  const ids = ['simpleModeBtn', 'carBtn287', 'langBtn', 'themeBtn'];
  const rows = [];
  for (const id of ids) {
    const box = await p.evaluate((id) => {
      const e = document.getElementById(id);
      if (!e || !(e.offsetWidth || e.offsetHeight)) return null;
      const r = e.getBoundingClientRect();
      const x = Math.max(0, r.left - 10), y = Math.max(0, r.top - 10);
      return { x, y, width: Math.min(390 - x, r.width + 20), height: Math.min(844 - y, r.height + 20) };
    }, id);
    if (!box || box.width < 20 || box.height < 20) { rows.push({ id, skip: 'not on screen' }); continue; }
    await p.evaluate(() => { document.body.setAttribute('tabindex', '-1'); document.body.focus(); });
    await p.waitForTimeout(120);
    const plain = decodePNG(await p.screenshot({ clip: box }));
    let reached = false;
    for (let i = 0; i < 40 && !reached; i++) { await p.keyboard.press('Tab'); reached = await p.evaluate((id) => document.activeElement && document.activeElement.id === id, id); }
    if (!reached) { rows.push({ id, skip: 'not reachable by keyboard' }); continue; }
    await p.waitForTimeout(120);
    const focused = decodePNG(await p.screenshot({ clip: box }));
    let changed = 0, best = null;
    for (let y = 0; y < Math.min(plain.h, focused.h); y++) for (let x = 0; x < Math.min(plain.w, focused.w); x++) {
      const i1 = (y * plain.w + x) * plain.ch, i2 = (y * focused.w + x) * focused.ch;
      const a = [focused.data[i2], focused.data[i2 + 1], focused.data[i2 + 2]];
      const b = [plain.data[i1], plain.data[i1 + 1], plain.data[i1 + 2]];
      if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) > 20) { changed++; const r = ratio(a, b); if (!best || r > best) best = r; }
    }
    rows.push({ id, changed, best: best === null ? null : Math.round(best * 100) / 100 });
  }
  console.log('MEASURED ' + JSON.stringify(rows));
  const problems = [];
  for (const r of rows) {
    if (r.skip) { problems.push(r.id + ': ' + r.skip); continue; }
    if (!r.changed) problems.push(r.id + ': nothing changes on screen when it takes focus');
    else if (r.best < 3) problems.push(r.id + ': the focus ring reaches only ' + r.best + ':1 against what is behind it');
  }
  if (problems.length) { problems.forEach((x) => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 3551: every sampled control shows a focus ring at 3:1 or better against its background');
});
