/* Round 3568: bigger tap targets is the setting a person turns on when their thumbs need more room. Two
   switches in the download panel came out SMALLER with it on - 46x28 became 24x24 - because the blanket
   rule that sizes real checkboxes for that mode also caught the two switches, which have their own shape.
   This measures both switches in both modes and holds that turning the mode on never shrinks a control. */
const fx = require('./vp-fixtures.cjs');
require('./round538-harness.cjs')(async ({ p }) => {
  async function measure(bigTap) {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate((bt) => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, bigTap: bt })); }, bigTap);
    await p.goto('http://localhost:8538/?cb=sw' + Number(bigTap), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(600);
    await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
    await p.waitForTimeout(1800);
    return p.evaluate(() => {
      const ids = ['switchSpeak431', 'dlBulkMp3', 'rcAttach261', 'rvOnly261'];
      const out = { big: document.documentElement.classList.contains('big-tap'), sizes: {} };
      for (const id of ids) { const e = document.getElementById(id); if (!e) { out.sizes[id] = null; continue; } const r = e.getBoundingClientRect(); out.sizes[id] = { w: Math.round(r.width), h: Math.round(r.height), type: e.type || e.tagName }; }
      return out;
    });
  }
  const off = await measure(false), on = await measure(true);
  console.log('SW ' + JSON.stringify({ off, on }));
  const problems = [];
  for (const id of ['switchSpeak431', 'dlBulkMp3']) {
    const a = off.sizes[id], b = on.sizes[id];
    if (!a || !b) { problems.push(id + ' is missing (' + JSON.stringify(a) + '/' + JSON.stringify(b) + ')'); continue; }
    if (b.w < a.w || b.h < a.h) problems.push(id + ' shrinks with bigger tap targets on: ' + a.w + 'x' + a.h + ' -> ' + b.w + 'x' + b.h);
  }
  for (const id of ['rcAttach261', 'rvOnly261']) {
    const b = on.sizes[id];
    if (b && (b.w < 20 || b.w > 26 || b.h < 20 || b.h > 26)) problems.push(id + ' is a real checkbox and should stay around 22-24px, it is ' + b.w + 'x' + b.h);
  }
  if (problems.length) { problems.forEach((x) => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 3568: bigger tap targets leaves the two switches at ' + on.sizes.switchSpeak431.w + 'x' + on.sizes.switchSpeak431.h + ' and ' + on.sizes.dlBulkMp3.w + 'x' + on.sizes.dlBulkMp3.h + ', and real checkboxes stay 24px');
});
