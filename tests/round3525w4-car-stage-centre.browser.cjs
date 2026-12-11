const assert = require('node:assert/strict');
const fx = require('./vp-fixtures.cjs');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3525: the stage top-aligns its content whenever the window is 400px tall or less. That rule exists so
// the controls sit below a docked video, but it also applies when nothing is docked: at 844x390 with a local file
// the controls sat 12px from the top with 118px of empty screen under them, so the stage looked top-heavy. It
// centres when nothing is docked and stays top-aligned when a video is up.

for (const [w, h] of [[844, 390], [568, 320]]) {
  await p.setViewportSize({ width: w, height: h });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.goto('http://localhost:8538/?cb=r3525', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(700);
  await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
  await p.waitForTimeout(1600);
  await p.evaluate(() => { const b = document.getElementById('carBtn287'); b.scrollIntoView({ block: 'center', behavior: 'instant' }); b.focus(); b.click(); });
  await p.waitForTimeout(800);

  const geo = () => p.evaluate(() => {
    const ov = document.getElementById('vpCar287');
    const content = ov.querySelector('.car-content432').getBoundingClientRect();
    return {
      vh: innerHeight,
      top: Math.round(content.top), bottom: Math.round(content.bottom),
      centre: Math.round((content.top + content.bottom) / 2),
      docked: ov.classList.contains('car-with-video432'),
    };
  });
  const g = await geo();
  const tag = w + 'x' + h;
  assert.equal(g.docked, false, tag + ': the stage is in docked mode for a local file');
  const offCentre = Math.abs(g.centre - Math.round(g.vh / 2));
  assert.ok(offCentre <= 8, tag + ': the stage\'s controls sit ' + offCentre + 'px off the middle (top gap ' + g.top + ', bottom gap ' + (g.vh - g.bottom) + ')');

  // With a video up the controls start under it: the docked path sets the stage's padding-top from the dock's own
  // measured bottom, so this puts the stage in that state the way paint() does and checks the controls follow it
  // rather than centring themselves over the video.
  const dockedGeo = await p.evaluate(() => {
    const ov = document.getElementById('vpCar287');
    ov.classList.add('car-with-video432');
    ov.style.paddingTop = '120px';
    const content = ov.querySelector('.car-content432').getBoundingClientRect();
    const out = { top: Math.round(content.top), vh: innerHeight };
    ov.style.paddingTop = '';
    ov.classList.remove('car-with-video432');
    return out;
  });
  assert.ok(dockedGeo.top >= 118 && dockedGeo.top <= 132, tag + ': with a video up the controls do not start under it (' + dockedGeo.top + 'px against a 120px dock)');
}

assert.deepEqual(errors, []);
console.log('PASS: the car stage centres its controls when nothing is docked and still starts them at the top when a video is up.');
});
