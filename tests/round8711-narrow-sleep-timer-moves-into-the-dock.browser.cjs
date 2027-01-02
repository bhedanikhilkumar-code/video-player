// Round 8711: at 200% zoom on a 320-wide phone the dock covers 268 of the 284px screen, so the floating sleep
// pill had no room above it. Measured with a timer armed and the dock open: the pill sat at top -34 (34px above
// the screen) and, because the dock is a top-layer popover, hit-testing the pill's own visible area returned
// miniTap7636 - the part that was on screen belonged to the dock, so the timer could not be seen or cancelled.
// The toast was at top -2 for the same reason.
// Below 200px the timer now moves into the chip that armed it: the chip shows the countdown and opens the same
// sheet with Off, and the pill is hidden while the dock is open. The toast stays in the top layer (it already
// had popover="manual") and is pinned to the top edge so it is wholly on screen.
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
  const openMini = async () => { await p.evaluate(() => { window.__vpCarVideo432 = true; window.dispatchEvent(new Event('scroll')); }); await p.waitForTimeout(900); };
  const armTimer = async () => { await p.evaluate(() => { const b = document.getElementById('miniSleepBtn304'); if (b) b.click(); }); await p.waitForTimeout(1200); };
  const rows = [];

  // ---- the narrow stage: the chip carries the timer and cancels it ----
  await load(160, 284);
  await openMini();
  await armTimer();
  const narrow = await p.evaluate(() => {
    const chip = document.getElementById('miniSleepBtn304');
    const r = chip.getBoundingClientRect();
    const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
    const pill = document.getElementById('sleepPill');
    const pr = pill.getBoundingClientRect();
    const toast = document.getElementById('vpToast');
    const tr = toast ? toast.getBoundingClientRect() : null;
    const above = [];
    document.querySelectorAll('body *').forEach(el => {
      const cs = getComputedStyle(el);
      if (cs.position !== 'fixed' && !el.matches(':popover-open')) return;
      const b = el.getBoundingClientRect();
      if (b.width <= 0 || b.height <= 0 || +cs.opacity <= 0.05) return;
      if (b.bottom <= 0 || b.top >= innerHeight) return;
      if (b.top < -0.5) above.push((el.id || el.className || el.tagName).toString().slice(0, 20) + '@' + Math.round(b.top));
    });
    return { vw: innerWidth, vh: innerHeight, chipText: (chip.textContent || '').trim(), chipReachable: hit ? (hit === chip || chip.contains(hit)) : false,
      hitId: hit ? (hit.id || hit.className || hit.tagName).toString().slice(0, 20) : null,
      pillShown: pr.width > 0 && pr.height > 0 && +getComputedStyle(pill).opacity > 0.05,
      toast: tr ? { top: Math.round(tr.top), bottom: Math.round(tr.bottom), inside: tr.top >= -0.5 && tr.bottom <= innerHeight + 0.5 } : null,
      aboveTopEdge: above };
  });
  assert.equal(narrow.vw, 160, 'the viewport is 160 CSS px wide (' + narrow.vw + ')');
  assert.match(narrow.chipText, /\d+:\d\d/, 'the dock chip carries the countdown (' + narrow.chipText + ')');
  assert.ok(narrow.chipReachable, 'the chip that shows the timer is the thing under its own centre, not the dock tap layer (' + narrow.hitId + ')');
  assert.equal(narrow.pillShown, false, 'the floating pill is hidden while the dock is open at this width');
  assert.deepEqual(narrow.aboveTopEdge, [], 'nothing visible sits above the top edge (' + narrow.aboveTopEdge.join(', ') + ')');
  if (narrow.toast) assert.ok(narrow.toast.inside, 'a note fired in this state is wholly on screen (' + JSON.stringify(narrow.toast) + ')');
  // the countdown keeps counting
  const first = narrow.chipText;
  await p.waitForTimeout(1400);
  const later = await p.evaluate(() => (document.getElementById('miniSleepBtn304').textContent || '').trim());
  const secs = (t) => { const m = /(\d+):(\d\d)/.exec(t); return m ? (+m[1]) * 60 + (+m[2]) : null; };
  assert.match(later, /\d+:\d\d/, 'the countdown is still a countdown a second later (' + later + ')');
  assert.ok(secs(later) < secs(first), 'and it counts down (' + first + ' -> ' + later + ')');
  // cancelling from the chip's own sheet
  const cancelled = await p.evaluate(async () => {
    document.getElementById('miniSleepBtn304').click();
    await new Promise(r => setTimeout(r, 500));
    const off = document.getElementById('miniSleepOff3390');
    if (!off) return { missing: true };
    const b = off.getBoundingClientRect();
    const hit = document.elementFromPoint(Math.round(b.left + b.width / 2), Math.round(b.top + b.height / 2));
    const reachable = hit ? (hit === off || off.contains(hit)) : false;
    off.click();
    await new Promise(r => setTimeout(r, 600));
    return { reachable, chipAfter: (document.getElementById('miniSleepBtn304').textContent || '').trim() };
  });
  assert.ok(cancelled.reachable, 'the Off control in the chip\'s sheet is reachable (' + JSON.stringify(cancelled) + ')');
  assert.ok(!/\d+:\d\d/.test(cancelled.chipAfter), 'and cancelling clears the countdown (' + cancelled.chipAfter + ')');
  rows.push('160x284: chip "' + first + '" -> "' + later + '", reachable, Off reachable, cancelled to "' + cancelled.chipAfter + '", pill hidden, nothing above the top edge, note ' + JSON.stringify(narrow.toast));

  // ---- the dock closed at this width: the pill is still the way it was ----
  await p.evaluate(() => { window.__vpCarVideo432 = false; document.documentElement.classList.remove('car-video432'); window.dispatchEvent(new Event('scroll')); });
  await p.waitForTimeout(600);
  await p.evaluate(() => { const b = document.getElementById('miniSleepBtn304'); if (b) b.click(); });
  await p.waitForTimeout(900);
  const closed = await p.evaluate(() => { const pill = document.getElementById('sleepPill'); const b = pill.getBoundingClientRect();
    return { shown: b.width > 0 && b.height > 0 && +getComputedStyle(pill).opacity > 0.05, top: Math.round(b.top), bottom: Math.round(b.bottom), vh: innerHeight }; });
  assert.ok(closed.shown, 'with the dock closed the pill still shows at 160 (' + JSON.stringify(closed) + ')');
  rows.push('160x284 dock closed: pill shown at ' + closed.top + '..' + closed.bottom + ' of ' + closed.vh);

  // ---- the wider sizes are untouched ----
  for (const [w, h] of [[320, 568], [390, 844]]) {
    await load(w, h);
    await openMini();
    await armTimer();
    const m = await p.evaluate(() => { const pill = document.getElementById('sleepPill'); const b = pill.getBoundingClientRect();
      const dock = document.getElementById('playerDock').getBoundingClientRect();
      return { shown: b.width > 0 && b.height > 0 && +getComputedStyle(pill).opacity > 0.05,
        inside: b.top >= -0.5 && b.bottom <= innerHeight + 0.5, clearOfDock: b.bottom <= dock.top + 0.5,
        chip: (document.getElementById('miniSleepBtn304').textContent || '').trim() }; });
    assert.ok(m.shown, w + 'x' + h + ': the pill still shows (' + JSON.stringify(m) + ')');
    assert.ok(m.inside, w + 'x' + h + ': and is wholly on screen');
    assert.ok(m.clearOfDock, w + 'x' + h + ': and sits above the dock');
    rows.push(w + 'x' + h + ': pill shown and inside, chip reads "' + m.chip + '"');
  }
  assert.deepEqual((errors || []).filter(e => /error/i.test(String(e))), [], 'no page errors');
  console.log('PASS the narrow sleep timer lives in the dock chip\n  ' + rows.join('\n  '));
});
