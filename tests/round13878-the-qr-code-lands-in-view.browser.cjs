// GUARD-BUDGET: 120 s - measured 113 s and 111 s alone on 2026-12-30 between 00:04 and 00:07 on a quiet box (load
// 0.17 with 0 zombies for the first run), against the 90 s this line declared. The 57.3 s the old line carried was
// measured on 2026-12-24 with the box loaded and is no longer what the guard costs: at 90 s a landing that sampled it
// killed a guard that passes, which reads as red. The number here is a step above the measurement, not a guess - if a
// later run comes in above 120 s the guard is the thing to look at, not this line.
// Round 1386x (w19): tapping "QR code" drew the code 441px below the button and 71px below the fold,
// and nothing scrolled or took focus, so the tap looked dead.
// Red on the tree before the fix: #qrBox top 915 on an 844 screen, activeElement still loadBtn.
const R = __dirname + '/';
const assert = require('assert');

require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  const W = Number(process.env.W || 390);
  const fake = require(R + 'fake-player-iframe.cjs');
  const play = require(R + 'play-link.cjs');
  await p.setViewportSize({ width: W, height: 844 });
  await p.context().route('**/oembed**', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ title: 'QR guard video', author_name: 'Probe Channel' }) }));
  await boot();
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await boot();
  await fake.install(p);
  await play.playLink(p);
  await p.waitForTimeout(1400);

  await p.evaluate(() => { const b = document.getElementById('qrBtn'); b.scrollIntoView({ block: 'center' }); b.click(); });
  await p.waitForTimeout(1200);

  const out = await p.evaluate(() => {
    const box = document.getElementById('qrBox');
    const img = document.getElementById('qrImg');
    const r = box ? box.getBoundingClientRect() : null;
    const a = document.activeElement;
    return {
      vh: innerHeight,
      box: r ? { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) } : null,
      wholeInView: r ? (r.top >= 0 && r.bottom <= innerHeight) : false,
      qrDrawn: !!(img && img.querySelector('svg')),
      focused: !!(box && a && (a === box || box.contains(a))),
      activeId: a ? (a.id || a.tagName) : null
    };
  });

  assert.ok(out.box, 'the QR box exists after the tap');
  assert.ok(out.qrDrawn, 'the code is actually drawn, not an empty box');
  assert.ok(out.wholeInView, 'the whole QR box is on screen after the tap at ' + W + ': top ' + out.box.top + ', bottom ' + out.box.bottom + ', viewport ' + out.vh);
  assert.ok(out.focused, 'the QR box took focus after the tap at ' + W + ': focus is on ' + out.activeId);
  console.log('PASS qr-visible ' + W + ' box ' + JSON.stringify(out.box) + ' focus ' + out.activeId);
});
