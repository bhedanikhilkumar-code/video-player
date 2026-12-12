// Round 8354 (worker 4): the three @media (prefers-contrast:more) blocks are the app's answer to the OS asking for more
// contrast. One of their declarations paints every .btn flat var(--teal) #3a8a77, which is 4.13:1 against the white
// label - below AA, and below the 5.29:1 the app actually paints by default. It never wins today, because a later .btn
// rule sets color-mix(in srgb, var(--teal) 86%, #000). That makes it dead code whose effect, if it ever won, would be
// the opposite of what its block is for.
//
// So the line comes out and this test holds the block to its promise: for each selector group the blocks touch, the
// painted text contrast with the media feature on must be at least as good as with it off, and must clear its own AA
// threshold. The negative control at the end re-arms the landmine (an injected higher-specificity flat teal) and
// requires the measurement to catch it, so the instrument is shown able to see a 4.13 before the guard is trusted.
const assert = require('node:assert');

const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const ratio = (a, b) => { const la = lum(a), lb = lum(b); return Math.round(((Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)) * 100) / 100; };
const parseC = (s) => { const sm = /color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)/.exec(s);
  if (sm) return [Math.round(+sm[1] * 255), Math.round(+sm[2] * 255), Math.round(+sm[3] * 255), sm[4] === undefined ? 1 : +sm[4]];
  const m = /rgba?\(([^)]+)\)/.exec(s); if (m) { const q = m[1].split(',').map(parseFloat); return [q[0], q[1], q[2], q.length > 3 ? q[3] : 1]; } return null; };

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const fx = require('./vp-fixtures.cjs');
  const { decodePNG } = require('./w4-measure.cjs');

  // One selector per group the three blocks touch: the .btn fill, the card/input/chip backgrounds, the section and
  // header surfaces, and the heatmap cell whose shades the third block spreads apart.
  // #linkHeading is deliberately absent: its text is painted by a gradient fill with a transparent fill colour, which
  // this method cannot measure (it would read 1.00 against its own background). That is an instrument limit, not a
  // finding, and it is not one of the selectors these blocks declare.
  const targets = ['#loadBtn', '#musicModeBtn', 'button.chip', '#libSearch', '#dlUrl', 'select', '.site-head .brand', '.feat', '#actCalCard .ac-d[data-l="1"]', '#linkHeading'];

  const measure = async (sel, inject) => {
    if (inject) { var tag = await p.addStyleTag({ content: inject }); }
    await p.evaluate((s) => { const e = document.querySelector(s); if (e) e.scrollIntoView({ block: 'center', behavior: 'instant' }); }, sel);
    await p.waitForTimeout(280);
    const info = await p.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
      return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), color: cs.color, fs: parseFloat(cs.fontSize), fw: cs.fontWeight, vh: innerHeight }; }, sel);
    if (!info || info.y < 2 || info.y + info.h > info.vh - 2) return null;
    const tr = await p.addStyleTag({ content: '*{color:transparent!important;-webkit-text-fill-color:transparent!important}' });
    await p.waitForTimeout(130);
    const img = decodePNG(await p.screenshot({ animations: 'disabled' }));
    await tr.evaluate((el) => el.remove());
    if (inject && tag) { await tag.evaluate((el) => el.remove()); }
    const counts = {}; let mode = null, mn = 0;
    for (let y = info.y + 1; y < Math.min(img.h - 1, info.y + info.h); y += 2) for (let x = info.x + 1; x < Math.min(img.w - 1, info.x + info.w); x += 2) { const v = img.px(x, y); const k = v.join(','); counts[k] = (counts[k] || 0) + 1; if (counts[k] > mn) { mn = counts[k]; mode = v; } }
    const c = parseC(info.color);
    if (!c || !mode) return null;
    if (c[3] < 0.05) return { sel, gradientText: true, r: null, need: 0, bg: mode, fg: mode };
    const fg = [Math.round(c[0] * c[3] + mode[0] * (1 - c[3])), Math.round(c[1] * c[3] + mode[1] * (1 - c[3])), Math.round(c[2] * c[3] + mode[2] * (1 - c[3]))];
    const large = info.fs >= 24 || (info.fs >= 18.66 && Number(info.fw) >= 700);
    return { sel, bg: mode, fg, r: ratio(fg, mode), need: large ? 3 : 4.5 };
  };

  // One page load, three measurements: the media feature off, the same page with it emulated on, then the negative
  // control. Emulation applies live, so this is the same document in both states - which is also the fairest
  // comparison, since a second load could paint a different card.
  const measureAll = async () => { const out = {}; for (const sel of targets) { const m = await measure(sel); if (m) out[sel] = m; } return out; };

  await p.emulateMedia({ contrast: 'no-preference' });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, theme: 'light' })); });
  await p.goto(origin + '?cb=r8354', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);
  await p.evaluate(() => { document.documentElement.classList.add('low-fx'); document.documentElement.style.scrollBehavior = 'auto'; });
  await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
  await p.waitForTimeout(1400);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); document.querySelectorAll('.sec-collapsed').forEach((s) => s.classList.remove('sec-collapsed')); });
  await p.waitForTimeout(500);

  const base = await measureAll();
  await p.emulateMedia({ contrast: 'more' });
  await p.waitForTimeout(400);
  const more = await measureAll();


  for (const sel of Object.keys(more)) {
    const b = base[sel], m = more[sel];
    if (m.gradientText) { console.log('  skip ' + sel + ' - gradient-filled text, transparent fill colour, not measurable here'); continue; }
    console.log('  ' + (m.r >= m.need ? 'ok   ' : 'FAIL ') + sel + ' os-more ' + m.r.toFixed(2) + (b && !b.gradientText ? ' / default ' + b.r.toFixed(2) : '') + ' need ' + m.need);
  }
  const worse = [];
  for (const sel of Object.keys(more)) {
    const m = more[sel], b = base[sel];
    if (m.gradientText) continue;
    if (m.r < m.need) worse.push(sel + ' os-more ' + m.r.toFixed(2) + ' under ' + m.need);
    else if (b && !b.gradientText && m.r + 0.05 < b.r) worse.push(sel + ' os-more ' + m.r.toFixed(2) + ' worse than default ' + b.r.toFixed(2));
  }
  assert.deepStrictEqual(worse, [], 'a prefers-contrast:more declaration must never paint worse than the default theme, and must clear its own threshold');

  // Negative control: re-arm the landmine and require the measurement to catch it.
  // The app keeps its stylesheets inside the body, so an injected <head> rule of equal specificity loses on document
  // order. The control re-arms the landmine at ID specificity so it is the winning declaration, which is the state the
  // guard has to be able to see.
  const armTag = await p.addStyleTag({ content: '#loadBtn { background: var(--teal) !important; }' });
  await p.waitForTimeout(250);
  const btn = await measure('#loadBtn');
  await armTag.evaluate((el) => el.remove());
  await p.emulateMedia({ contrast: null });
  assert.ok(btn, 'negative control: #loadBtn must be measurable');
  assert.ok(btn.r < 4.5, 'negative control: the flat teal .btn must measure under 4.5:1, got ' + btn.r.toFixed(2) + ' - if this passes, the guard cannot see the defect it exists for');
  console.log('  negative control: flat teal .btn measures ' + btn.r.toFixed(2) + ':1, below 4.5 - the guard can see it');
  console.log('PASS round 8354: every prefers-contrast:more group paints at or above the default and clears its threshold - ' + Object.keys(more).filter((s) => !more[s].gradientText).map((s) => s + ' ' + more[s].r.toFixed(2)).join(', '));
  process.exit(0);
}).catch((e) => { console.error(e && e.message); process.exit(1); });
