// Round 8713: at 200% zoom the floating sleep pill is capped at 128px wide, but its row cannot shrink - the
// countdown label, the +10 chip and the X are 176px of min-content. The overflow spilled out of the pill and
// off the screen: measured at 160x284 with the pill shown and the dock closed, the label was crushed to 61x78,
// +10 ended at 171.6 and the X sat at 179.6..209.6 - wholly past the 160px edge, so the pill's only cancel
// control could not be reached at all.
// Below 200px the pill now takes the screen width and wraps its controls under the label, so every part of it
// is inside its own box and inside the viewport.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c,errors}) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  function wav(sec, rate = 8000) { const n = sec * rate, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(3000 * Math.sin(i / 8)), 44 + i * 2); return b; }
  const load = async (w, h) => {
    await p.setViewportSize({ width: w, height: h });
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.locator('#lpFile').setInputFiles({ name: 't.wav', mimeType: 'audio/wav', buffer: wav(40) });
    await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 1 && lpVideo.duration > 20, null, { timeout: 15000 });
    await p.evaluate(() => { lpVideo.muted = true; lpVideo.currentTime = 5; });
  };
  // arm the timer through the mini dock's own chip, then close the dock: the floating pill is then the only
  // timer UI, which is the state this round is about
  const armAndClose = async () => {
    await p.evaluate(() => { window.__vpCarVideo432 = true; window.dispatchEvent(new Event('scroll')); });
    await p.waitForTimeout(900);
    await p.evaluate(() => { const b = document.getElementById('miniSleepBtn304'); if (b) b.click(); });
    await p.waitForTimeout(1200);
    await p.evaluate(() => { window.__vpCarVideo432 = false; document.documentElement.classList.remove('car-video432'); window.dispatchEvent(new Event('scroll')); });
    await p.waitForTimeout(1200);
  };
  // The page never goes quiet (6,860 mutations in 60s) and the countdown mutates it every second, so a position
  // is taken once four readings in a row agree - the settle substitute this lane uses instead of a quiet window.
  const settle = async () => {
    const snap = () => p.evaluate(() => ['sleepPill','sleepPillGo','sleepPillPlus','sleepPillOff'].map(id => {
      const e = document.getElementById(id); if (!e) return ''; const b = e.getBoundingClientRect();
      return [Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height)].join(',');
    }).join('|'));
    let last = null, same = 0;
    for (let i = 0; i < 40 && same < 4; i++) { const s = await snap(); if (s === last) same++; else { same = 0; last = s; } await p.waitForTimeout(90); }
    return same >= 4;
  };
  const measure = () => p.evaluate(() => {
    const pill = document.getElementById('sleepPill');
    const pb = pill.getBoundingClientRect();
    const inPill = (r) => r.left >= pb.left - 0.5 && r.right <= pb.right + 0.5 && r.top >= pb.top - 0.5 && r.bottom <= pb.bottom + 0.5;
    const inView = (r) => r.left >= -0.5 && r.right <= innerWidth + 0.5 && r.top >= -0.5 && r.bottom <= innerHeight + 0.5;
    const one = (id) => {
      const e = document.getElementById(id); const r = e.getBoundingClientRect();
      const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
      return { id, text: (e.textContent || '').trim().slice(0, 28), w: Math.round(r.width), h: Math.round(r.height),
        l: Math.round(r.left), r: Math.round(r.right),
        inPill: inPill(r), inView: inView(r),
        reachable: hit ? (hit === e || e.contains(hit)) : false,
        hitId: hit ? (hit.id || hit.className || hit.tagName).toString().slice(0, 24) : null };
    };
    return { vw: innerWidth, vh: innerHeight,
      shown: pill.classList.contains('show') && +getComputedStyle(pill).opacity > 0.05,
      pill: { l: Math.round(pb.left), r: Math.round(pb.right), t: Math.round(pb.top), b: Math.round(pb.bottom), w: Math.round(pb.width), h: Math.round(pb.height),
        sw: pill.scrollWidth, cw: pill.clientWidth, inView: inView(pb), overflows: pill.scrollWidth > pill.clientWidth + 1 },
      go: one('sleepPillGo'), plus: one('sleepPillPlus'), off: one('sleepPillOff') };
  });
  const rows = [];

  // ---- 200% zoom: nothing overflows, and the X is on screen and tappable ----
  await load(160, 284);
  await armAndClose();
  const stable = await settle();
  const m = await measure();
  assert.ok(stable, 'the pill held still for four readings before it was measured');
  assert.equal(m.vw, 160, 'the viewport is 160 CSS px wide (' + m.vw + ')');
  assert.ok(m.shown, 'the pill is shown with the dock closed and a timer armed');
  assert.ok(m.pill.inView, 'the pill is wholly on screen (' + JSON.stringify(m.pill) + ')');
  assert.equal(m.pill.overflows, false, 'the pill\'s own content does not overflow its box (' + m.pill.sw + ' in ' + m.pill.cw + ')');
  for (const part of [m.go, m.plus, m.off]) {
    assert.ok(part.inPill, part.id + ': sits inside the pill\'s box (' + JSON.stringify(part) + ')');
    assert.ok(part.inView, part.id + ': and inside the viewport (' + JSON.stringify(part) + ')');
  }
  assert.match(m.go.text, /Pauses|\d+:\d\d/, 'the countdown is still the pill\'s label (' + m.go.text + ')');
  assert.ok(m.go.w >= 80, 'the label has room to be read (' + m.go.w + 'px wide)');
  assert.ok(m.off.reachable, 'the X is the thing under its own centre, so it can be tapped (' + m.off.hitId + ')');
  assert.ok(m.plus.reachable, '+10 is the thing under its own centre (' + m.plus.hitId + ')');
  // Round 8417 restatement: the pill's own right edge, not the document. documentElement.scrollWidth on this page is
  // always wider than the screen because #featNav is a horizontal scroller and body has overflow-x: clip, so it never
  // described the pill; the page-level claim belongs to round 8417 and is not repeated here.
  assert.ok(m.pill.r <= m.vw, 'the pill ends inside the 160px screen (' + m.pill.l + '..' + m.pill.r + ' of ' + m.vw + ')');
  rows.push('160x284: pill ' + m.pill.w + 'x' + m.pill.h + ' at ' + m.pill.l + '..' + m.pill.r + ', content ' + m.pill.sw + ' in ' + m.pill.cw + ', label ' + m.go.w + 'x' + m.go.h + ' "' + m.go.text + '", +10 at ' + m.plus.l + '..' + m.plus.r + ', X at ' + m.off.l + '..' + m.off.r + ' reachable');

  // tapping the X from there still cancels
  const cancelled = await p.evaluate(async () => {
    document.getElementById('sleepPillOff').click();
    await new Promise(r => setTimeout(r, 700));
    const pill = document.getElementById('sleepPill');
    return { shown: pill.classList.contains('show') };
  });
  assert.equal(cancelled.shown, false, 'and tapping it cancels the timer');
  rows.push('160x284: X tapped, pill gone');

  // ---- the wider sizes are untouched: one row, everything on screen ----
  for (const [w, h] of [[320, 568], [390, 844]]) {
    await load(w, h);
    await armAndClose();
    const s = await settle();
    const x = await measure();
    assert.ok(s, w + 'x' + h + ': the pill held still for four readings');
    assert.ok(x.shown, w + 'x' + h + ': the pill is shown');
    assert.ok(x.pill.inView, w + 'x' + h + ': the pill is wholly on screen');
    assert.equal(x.pill.overflows, false, w + 'x' + h + ': nothing overflows the pill (' + x.pill.sw + ' in ' + x.pill.cw + ')');
    for (const part of [x.go, x.plus, x.off]) assert.ok(part.inView && part.inPill, w + 'x' + h + ': ' + part.id + ' is inside the pill and on screen (' + JSON.stringify(part) + ')');
    assert.ok(x.off.reachable, w + 'x' + h + ': the X is tappable (' + x.off.hitId + ')');
    assert.ok(x.pill.r <= x.vw, w + 'x' + h + ': the pill ends inside the screen (' + x.pill.l + '..' + x.pill.r + ' of ' + x.vw + ')');
    rows.push(w + 'x' + h + ': pill ' + x.pill.w + 'x' + x.pill.h + ', X at ' + x.off.l + '..' + x.off.r + ', all inside');
  }
  assert.deepEqual((errors || []).filter(e => /error/i.test(String(e))), [], 'no page errors');
  console.log('PASS the narrow sleep pill keeps its controls on screen\n  ' + rows.join('\n  '));
});
