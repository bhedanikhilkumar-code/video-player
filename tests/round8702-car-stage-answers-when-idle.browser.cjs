// Round 8702: with nothing loaded, the car stage's five big controls were silent no-ops. Measured at 320x568
// with no video: prev, back 10, play, forward 10 and next were all enabled (no disabled, no aria-disabled),
// and each press left the hint line, the live status region and the video untouched - 5 presses, 0 words.
// On a car mount that is a person pressing a button and looking away from the road to work out why nothing
// happened, so a press with nothing playing now says the sentence the stage's title already says, visibly and
// in the polite status region, and the line returns to the hint after it has been readable.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c,errors}) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await p.setViewportSize({ width: 320, height: 568 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  const IDLE = 'Nothing is playing yet - start a video first.';

  const openCar = async () => {
    const pt = await p.evaluate(() => { const e = document.getElementById('carBtn287'); e.scrollIntoView({ block: 'center' });
      const r = e.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; });
    await p.mouse.move(pt.x, pt.y); await p.mouse.down(); await p.mouse.up();
    await p.waitForTimeout(1100);
  };
  const stage = () => p.evaluate(() => {
    const ov = document.getElementById('vpCar287'); if (!ov) return { open: false };
    return { open: true, title: (ov.querySelector('#carTitle287') || {}).textContent || '',
      hint: (ov.querySelector('.car-hint') || {}).textContent || '',
      status: (ov.querySelector('#carNow287') || {}).textContent || '',
      video: (() => { const lv = window.lpVideo; const v = (lv && lv.currentSrc) ? lv : document.querySelector('video'); return v ? { src: !!v.currentSrc, ct: +v.currentTime.toFixed(2), paused: v.paused } : null; })() };
  });
  const press = async (sel) => {
    const pt = await p.evaluate(s => { const e = document.querySelector(s); if (!e) return null;
      const r = e.getBoundingClientRect(); const x = Math.round(r.left + r.width / 2), y = Math.round(r.top + r.height / 2);
      const hit = document.elementFromPoint(x, y); return { x, y, ok: hit && (hit === e || e.contains(hit)), hit: hit ? (hit.className || hit.tagName) : null }; }, sel);
    assert.ok(pt && pt.ok, 'the control is the thing under its own centre: ' + sel + ' (' + JSON.stringify(pt) + ')');
    await p.mouse.move(pt.x, pt.y); await p.mouse.down(); await p.waitForTimeout(50); await p.mouse.up();
    await p.waitForTimeout(350);
  };

  await openCar();
  const opened = await stage();
  assert.ok(opened.open, 'the car stage opened from the car mode button');
  assert.equal(opened.title, IDLE, 'with nothing loaded the stage says so (' + JSON.stringify(opened.title) + ')');
  const defaultHint = opened.hint;
  assert.ok(defaultHint && defaultHint.indexOf('Big controls') === 0, 'the hint starts as the road hint (' + JSON.stringify(defaultHint) + ')');

  // every transport control answers while nothing is playing
  const rows = [];
  for (const k of ['car-prev', 'car-back', 'car-play', 'car-fwd', 'car-next']) {
    await press('#vpCar287 .' + k);
    const s = await stage();
    rows.push(k + ' hint=' + JSON.stringify(s.hint) + ' status=' + JSON.stringify(s.status) + ' ct=' + (s.video ? s.video.ct : 'none'));
    assert.equal(s.hint, IDLE, k + ': the stage answers a press with nothing playing (' + JSON.stringify(s.hint) + ')');
    assert.equal(s.status, IDLE, k + ': and the polite status region says the same (' + JSON.stringify(s.status) + ')');
    // let the line time out before the next press so each press is measured on its own
    await p.waitForTimeout(2900);
  }
  const after = await stage();
  assert.equal(after.hint, defaultHint, 'the line returns to the road hint after it has been readable (' + JSON.stringify(after.hint) + ')');

  // and a real press still does its job: with a clip loaded, forward moves the position and the stage does not
  // claim nothing is playing. The clip is generated here so the test carries its own fixture.
  function wav(sec, rate = 8000) { const n = sec * rate, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(3000 * Math.sin(i / 8)), 44 + i * 2); return b; }
  await p.evaluate(() => { const ov = document.getElementById('vpCar287'); if (ov) ov.querySelector('.car-exit').click(); });
  await p.waitForTimeout(700);
  await p.locator('#lpFile').setInputFiles({ name: 'owned-tone.wav', mimeType: 'audio/wav', buffer: wav(40) });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 1 && lpVideo.duration > 20, null, { timeout: 15000 });
  await p.evaluate(() => { lpVideo.muted = true; lpVideo.currentTime = 5; });
  await p.waitForTimeout(300);
  await openCar();
  const playing = await stage();
  assert.ok(playing.video && playing.video.src, 'a clip is loaded before the live press (' + JSON.stringify(playing.video) + ')');
  const before = playing.video.ct;
  await press('#vpCar287 .car-fwd');
  await p.waitForTimeout(400);
  const moved = await stage();
  rows.push('with a clip: ct ' + before + ' -> ' + (moved.video ? moved.video.ct : 'none') + ' hint=' + JSON.stringify(moved.hint));
  assert.ok(moved.video && moved.video.ct > before, 'with a clip loaded, forward still moves the position (' + before + ' -> ' + (moved.video ? moved.video.ct : 'none') + ')');
  assert.notEqual(moved.hint, IDLE, 'and it does not say nothing is playing while a clip is loaded');
  assert.deepEqual((errors || []).filter(e => /error/i.test(String(e))), [], 'no page errors');
  console.log('PASS the car stage answers every transport press while nothing is playing\n  ' + rows.join('\n  '));
});
