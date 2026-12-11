const fx=require('./vp-fixtures.cjs');
const assert = require('node:assert/strict');
const fs = require('fs');
const zlib = require('zlib');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3511: the stage's focus ring is the page's teal (58,138,119). Over the stage's dark veil that measures
// 2.83:1 in light, 2.92:1 in dark, 2.96:1 in OLED and 2.47:1 in high contrast - under the 3:1 a focus indicator
// needs to be seen. The ring on this stage gets a colour that clears 3:1 against both the stage and the button.

function decodePNG(file) {
  const buf = fs.readFileSync(file);
  let off = 8, w = 0, h = 0, ctype = 0, depth = 0, inter = 0; const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off), type = buf.toString('ascii', off + 4, off + 8), data = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); depth = data[8]; ctype = data[9]; inter = data[12]; }
    else if (type === 'IDAT') idat.push(data); else if (type === 'IEND') break;
    off += 12 + len;
  }
  assert.equal(depth, 8); assert.equal(inter, 0);
  const ch = ctype === 6 ? 4 : 3, raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * ch, out = Buffer.alloc(h * stride);
  let q = 0;
  for (let y = 0; y < h; y++) {
    const f = raw[q++], line = raw.subarray(q, q + stride); q += stride;
    const cur = out.subarray(y * stride, (y + 1) * stride), prev = y ? out.subarray((y - 1) * stride, y * stride) : null;
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? cur[x - ch] : 0, b = prev ? prev[x] : 0, c = (prev && x >= ch) ? prev[x - ch] : 0;
      let v = line[x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c); }
      cur[x] = v & 255;
    }
  }
  return { width: w, height: h, at(x, y) { const i = y * stride + x * ch; return [out[i], out[i + 1], out[i + 2]]; } };
}
const lum = px => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(px[0]) + 0.7152 * f(px[1]) + 0.0722 * f(px[2]); };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return Math.round(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)) * 100) / 100; };
const mode = list => { const m = new Map(); for (const v of list) { const k = v.join(','); m.set(k, (m.get(k) || 0) + 1); } let best = null, n = 0; for (const [k, c] of m) if (c > n) { n = c; best = k.split(',').map(Number); } return best; };

async function boot(prefs) {
  await p.evaluate(o => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify(Object.assign({ lang: 'en', langPick360: true, lowFxHinted: true }, o)));
  }, prefs);
  await p.goto('http://localhost:8538/?cb=r3511', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
  await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const b = document.getElementById('carBtn287'); b.scrollIntoView({ block: 'center', behavior: 'instant' }); b.focus(); b.click(); });
  await p.waitForTimeout(700);
}
// The app paints the theme itself, so every measurement proves the theme it claims is the one on screen.
async function measure(name, expect) {
  const live = await p.evaluate(() => ({ theme: document.documentElement.getAttribute('data-theme') || 'none', oled: document.documentElement.classList.contains('oled'), hc: document.documentElement.classList.contains('high-contrast') }));
  assert.deepEqual(live, expect, name + ': the theme on screen is not the one asked for');
  for (const sel of ['#vpCar287 .car-exit', '#vpCar287 .car-play']) {
    const c = await p.evaluate(s => { const b = document.querySelector(s).getBoundingClientRect(); return { x: Math.round(b.left), y: Math.round(b.top), width: Math.round(b.width), height: Math.round(b.height) }; }, sel);
    const pad = 10;
    const box = { x: Math.max(0, c.x - pad), y: Math.max(0, c.y - pad), width: c.width + pad * 2, height: c.height + pad * 2 };
    const tag = name.replace(/ /g, '') + '-' + sel.split(' ')[1].replace('.', '');
    await p.evaluate(s => document.querySelector(s).blur(), sel);
    await p.waitForTimeout(200);
    await p.screenshot({ path: '/tmp/w4-r-' + tag + '-rest.png', clip: box });
    await p.evaluate(s => document.querySelector(s).focus(), sel);
    await p.waitForTimeout(300);
    await p.screenshot({ path: '/tmp/w4-r-' + tag + '-on.png', clip: box });
    const A = decodePNG('/tmp/w4-r-' + tag + '-rest.png'), B = decodePNG('/tmp/w4-r-' + tag + '-on.png');
    const ring = [], btn = [], stage = [];
    for (let y = 0; y < A.height; y++) for (let x = 0; x < A.width; x++) {
      const a = A.at(x, y), b = B.at(x, y);
      const inBtn = x >= pad + 4 && x < pad + c.width - 4 && y >= pad + 4 && y < pad + c.height - 4;
      const inBand = x < 6 || y < 6 || x >= A.width - 6 || y >= A.height - 6;
      if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) > 40) ring.push(b);
      else if (inBtn) btn.push(a);
      else if (inBand) stage.push(a);
    }
    const ringC = mode(ring), btnC = mode(btn), stageC = mode(stage);
    assert.ok(ring.length > 200, name + ': no focus ring on ' + sel);
    const rStage = ratio(ringC, stageC), rBtn = ratio(ringC, btnC);
    const worst = Math.min(rStage, rBtn);
    assert.ok(worst >= 3, name + ': the focus ring on ' + sel.split(' ')[1] + ' is ' + JSON.stringify(ringC) + ' at ' + rStage + ':1 against the stage and ' + rBtn + ':1 against the button, under the 3:1 a focus indicator needs');
  }
}

await p.setViewportSize({ width: 844, height: 390 });
await boot({});
for (const [name, theme, oled] of [['light', null, false], ['dark', 'dark', false], ['oled', 'dark', true]]) {
  await p.evaluate(([t, o]) => {
    const r = document.documentElement;
    r.removeAttribute('data-theme'); r.classList.remove('oled');
    if (t) r.setAttribute('data-theme', t);
    if (o) r.classList.add('oled');
  }, [theme, oled]);
  await p.waitForTimeout(450);
  await measure(name, { theme: theme || 'none', oled, hc: false });
}
// High contrast is the app's own switch, not a class we can add after the fact: turn it on the way a user does.
await p.evaluate(() => { const r = document.documentElement; r.removeAttribute('data-theme'); r.classList.remove('oled'); });
await p.waitForTimeout(300);
await p.evaluate(() => document.getElementById('a11yHc').click());
await p.waitForTimeout(450);
await measure('high contrast', { theme: 'none', oled: false, hc: true });

assert.deepEqual(errors, []);
console.log('PASS: the stage\'s focus ring clears 3:1 against both the stage and the button in light, dark, OLED and high contrast.');
});
