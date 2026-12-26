// Round 8704: round 8703 raised the car stage's volume slider to 44px in the short-viewport layout and the
// 480x240 stage paid for it with 6px of scroll - the exit chip sat that far under the fold. Two space changes
// made no measurable difference, and the measurement pass showed why: the content box was 235px in a 240px
// stage with 8px of padding, and the gap between its children was 18px, set by a rule appended after the
// short-height block. The gap is 12px at short heights now - enough for the 6px and no less, because the gap is
// what makes the transport buttons read as separate controls rather than one long bar. This test pins the gap
// itself as well as the scroll, so a later pass cannot close the gap to save space the stage no longer needs.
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
    const c = ov.querySelector('.car-content432'); const cs = getComputedStyle(c);
    const kids = Array.from(c.children).filter(e => e.getBoundingClientRect().height > 0);
    const exit = ov.querySelector('.car-exit').getBoundingClientRect();
    const controls = [];
    ov.querySelectorAll('button, input[type=range]').forEach(el => {
      const r = el.getBoundingClientRect();
      controls.push({ name: (el.className || el.type).toString().slice(0, 18), w: Math.round(r.width), h: Math.round(r.height), min: Math.round(Math.min(r.width, r.height)) });
    });
    return { open: true, vh: innerHeight, gap: cs.gap, rowGap: cs.rowGap, scroll: ov.scrollHeight - ov.clientHeight,
      exitInsideWithoutScrolling: exit.top >= 0 && exit.bottom <= innerHeight,
      exitBottom: Math.round(exit.bottom), contentH: Math.round(c.getBoundingClientRect().height),
      kids: kids.length, controls };
  });
  const rows = [];
  // the short-height stage: the gap closes to 12 and the scroll goes to zero
  await p.setViewportSize({ width: 480, height: 240 }); await p.waitForTimeout(500);
  await openCar();
  const short = await measure();
  assert.ok(short.open, 'the car stage opened at 480x240');
  assert.equal(short.gap, '12px', 'the short-height gap is 12px, not closed to nothing (' + short.gap + ')');
  assert.equal(short.scroll, 0, 'the stage needs no scrolling at 480x240 (' + short.scroll + 'px)');
  assert.ok(short.exitInsideWithoutScrolling, 'the exit chip is on the screen without scrolling the stage (bottom ' + short.exitBottom + ' of ' + short.vh + ')');
  for (const ctl of short.controls) assert.ok(ctl.min >= 44, '480x240: ' + ctl.name + ' still clears 44px (' + ctl.w + 'x' + ctl.h + ')');
  rows.push('480x240 gap=' + short.gap + ' scroll=' + short.scroll + ' exitBottom=' + short.exitBottom + '/' + short.vh + ' children=' + short.kids + ' ' + short.controls.map(x => x.name + ' ' + x.w + 'x' + x.h).join(' | '));
  await closeCar();
  // the taller stages keep the roomier gap: this rule is for short heights only
  for (const [w, h, wantGap] of [[568, 320, '12px'], [320, 568, '18px']]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(500);
    await openCar();
    const m = await measure();
    assert.ok(m.open, w + 'x' + h + ': the car stage opened');
    // the rule is a max-height rule, so 568x320 (320 tall) is short and gets 12px; a portrait stage does not
    assert.equal(m.gap, wantGap, w + 'x' + h + ': the gap is ' + wantGap + ' here (' + m.gap + ')');
    assert.equal(m.scroll, 0, w + 'x' + h + ': and does not scroll (' + m.scroll + 'px)');
    assert.ok(m.exitInsideWithoutScrolling, w + 'x' + h + ': the exit chip is on the screen without scrolling');
    rows.push(w + 'x' + h + ' gap=' + m.gap + ' scroll=' + m.scroll + ' exitBottom=' + m.exitBottom + '/' + m.vh);
    await closeCar();
  }
  assert.deepEqual((errors || []).filter(e => /error/i.test(String(e))), [], 'no page errors');
  console.log('PASS the car stage rows keep a real gap and the short stage no longer scrolls\n  ' + rows.join('\n  '));
});
