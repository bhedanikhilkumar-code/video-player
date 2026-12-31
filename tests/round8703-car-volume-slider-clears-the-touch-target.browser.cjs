// Round 8703: in the short-viewport layout the car stage's volume slider dropped to a 30px box while every
// button around it kept 48px - and the comment on that rule claims the tighter layout still clears the 44px
// tap target. The slider is the one control on the stage that is dragged rather than tapped, so it was the
// least forgiving place to be 14px short. The box is now 44px; the drawn track is the browser's own and stays
// as thin as it was. Measured at 568x320 with a clip playing before the change: volume 443x30, everything else
// 48x48 or larger. The stage is not uniformly tight - it is uniformly fine except in this one place.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c,errors}) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await p.setViewportSize({ width: 320, height: 568 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  function wav(sec, rate = 8000) { const n = sec * rate, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(3000 * Math.sin(i / 8)), 44 + i * 2); return b; }
  await p.locator('#lpFile').setInputFiles({ name: 'tone.wav', mimeType: 'audio/wav', buffer: wav(40) });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 1 && lpVideo.duration > 20, null, { timeout: 15000 });
  await p.evaluate(() => { lpVideo.muted = true; lpVideo.currentTime = 5; });
  const openCar = async () => {
    const pt = await p.evaluate(() => { const e = document.getElementById('carBtn287'); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; });
    await p.mouse.move(pt.x, pt.y); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(900);
  };
  const closeCar = async () => { await p.evaluate(() => { const ov = document.getElementById('vpCar287'); if (ov) ov.querySelector('.car-exit').click(); }); await p.waitForTimeout(500); };
  const measure = () => p.evaluate(() => {
    const ov = document.getElementById('vpCar287'); if (!ov) return { open: false };
    const sr = ov.getBoundingClientRect();
    const out = [];
    ov.querySelectorAll('button, input[type=range]').forEach(el => {
      const r = el.getBoundingClientRect(); const x = Math.round(r.left + r.width / 2), y = Math.round(r.top + r.height / 2);
      const hit = document.elementFromPoint(x, y);
      out.push({ name: (el.className || el.type).toString().slice(0, 20), label: el.getAttribute('aria-label') || (el.textContent || '').trim(),
        l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), min: Math.round(Math.min(r.width, r.height)),
        inside: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth, owns: hit ? (hit === el || el.contains(hit)) : false });
    });
    const overlaps = [];
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
      const a = out[i], b = out[j];
      if (a.l < b.l + b.w && b.l < a.l + a.w && a.t < b.t + b.h && b.t < a.t + a.h) overlaps.push(a.name + ' / ' + b.name);
    }
    return { open: true, vw: innerWidth, vh: innerHeight, stage: [Math.round(sr.top), Math.round(sr.bottom)],
      stageScroll: ov.scrollHeight - ov.clientHeight, controls: out, overlaps };
  });
  const rows = [];
  const cases = [[568, 320], [320, 568], [480, 240]];
  for (const [w, h] of cases) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(500);
    await openCar();
    const m = await measure();
    assert.ok(m.open, w + 'x' + h + ': the car stage opened');
    const vol = m.controls.find(x => /car-vol/.test(x.name));
    assert.ok(vol, w + 'x' + h + ': the volume slider is on the stage');
    assert.ok(vol.h >= 44, w + 'x' + h + ': the volume slider box clears the 44px touch target (' + vol.w + 'x' + vol.h + ')');
    assert.ok(vol.owns, w + 'x' + h + ': and its own centre hits the slider, not something over it');
    for (const ctl of m.controls) {
      assert.ok(ctl.min >= 44, w + 'x' + h + ': ' + ctl.name + ' clears 44px both ways (' + ctl.w + 'x' + ctl.h + ')');
      assert.ok(ctl.inside, w + 'x' + h + ': ' + ctl.name + ' is on the screen');
      assert.ok(ctl.owns, w + 'x' + h + ': ' + ctl.name + ' owns its own centre');
    }
    assert.deepEqual(m.overlaps, [], w + 'x' + h + ': no control overlaps another (' + m.overlaps.join(', ') + ')');
    // 480x240 with the video up is the tightest stage there is. The slider's box grew by 14px there and the
    // space reclaimed from the docked-video padding and the content ceiling did not cover all of it: 6px of
    // stage scroll remains, measured, and it is taken as the smaller cost than a 30px drag target. The exit
    // chip must still be reachable by scrolling the stage - a mode you cannot leave is worse than a slider
    // you have to aim at.
    if (h <= 240) {
      // Round 8704 took the 6px from the gap between the rows rather than from a control, so the allowance
      // this test used to carry is gone: the stage does not scroll at 480x240 any more.
      assert.equal(m.stageScroll, 0, w + 'x' + h + ': the stage does not need scrolling (' + m.stageScroll + 'px)');
      const reach = await p.evaluate(() => {
        const ov = document.getElementById('vpCar287'); ov.scrollTop = ov.scrollHeight;
        const b = ov.querySelector('.car-exit').getBoundingClientRect();
        return { inside: b.top >= 0 && b.bottom <= innerHeight, bot: Math.round(b.bottom), vh: innerHeight };
      });
      assert.ok(reach.inside, w + 'x' + h + ': the exit chip can be scrolled into reach (' + JSON.stringify(reach) + ')');
      await p.evaluate(() => { document.getElementById('vpCar287').scrollTop = 0; });
    } else {
      assert.equal(m.stageScroll, 0, w + 'x' + h + ': the stage does not need scrolling (' + m.stageScroll + 'px)');
    }
    const smallest = m.controls.reduce((a, b) => (b.min < a.min ? b : a));
    rows.push(w + 'x' + h + '  ' + m.controls.map(x => x.name + ' ' + x.w + 'x' + x.h).join(' | ') + '  smallest=' + smallest.name + ' ' + smallest.min + 'px');
    await closeCar();
  }
  assert.deepEqual((errors || []).filter(e => /error/i.test(String(e))), [], 'no page errors');
  console.log('PASS every car-stage control clears the touch target with its slider at 44px\n  ' + rows.join('\n  '));
});
