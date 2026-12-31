// Round 9105: the floating sleep pill's two chips are 30x26 and 69x30, and its countdown button is 39px tall -
// all below the 44px floor the app already declares for these three controls itself: html.big-tap sets
// :is(#sleepPillGo,#sleepPillPlus,#sleepPillOff){min-height:44px;min-width:44px}, so with Big tap off the pill
// asks for a smaller thumb than the app says a thumb needs. The pill is the only timer UI once the dock is
// closed, and +10 / the X are the two controls a person reaches for while falling asleep in the dark.
//
// Measured on merged main 7dcb985 with the pill armed and the dock closed:
//   320x568  pill 288x61, Go 139x39, +10 69x30, X 30x26
//   160x284  pill 144x93, Go 118x39, +10 69x30, X 30x26
//
// The 44px floor is not invented here: it is the same number the app applies to these three ids under Big tap,
// and the number round 9102 settled the rating stars on. The fix raises the controls, not the pill's width, so
// the pill stays inside the viewport at 200% zoom - which round 8713 already pinned and this round re-checks.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, errors }) => {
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
  // arm the timer through the mini dock's own chip, then close the dock, so the floating pill is the only timer UI
  const armAndClose = async () => {
    await p.evaluate(() => { window.__vpCarVideo432 = true; window.dispatchEvent(new Event('scroll')); });
    await p.waitForTimeout(900);
    await p.evaluate(() => { const b = document.getElementById('miniSleepBtn304'); if (b) b.click(); });
    await p.waitForTimeout(1200);
    await p.evaluate(() => { window.__vpCarVideo432 = false; document.documentElement.classList.remove('car-video432'); window.dispatchEvent(new Event('scroll')); });
    await p.waitForTimeout(1200);
  };
  // the countdown mutates the page every second, so a position is taken once four readings in a row agree
  const settle = async () => {
    const snap = () => p.evaluate(() => ['sleepPill', 'sleepPillGo', 'sleepPillPlus', 'sleepPillOff'].map(id => {
      const e = document.getElementById(id); if (!e) return '';
      const b = e.getBoundingClientRect();
      return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)].join(',');
    }).join('|'));
    let last = null, same = 0;
    for (let i = 0; i < 40 && same < 4; i++) { const s = await snap(); if (s === last) same++; else { same = 0; last = s; } await p.waitForTimeout(90); }
    return same >= 4;
  };
  const read = () => p.evaluate(() => {
    const one = (id) => {
      const e = document.getElementById(id); if (!e) return null;
      const b = e.getBoundingClientRect();
      const inside = (r) => r.left >= -0.5 && r.right <= innerWidth + 0.5 && r.top >= -0.5 && r.bottom <= innerHeight + 0.5;
      const hit = document.elementFromPoint(Math.round(b.left + b.width / 2), Math.round(b.top + b.height / 2));
      return { w: Math.round(b.width), h: Math.round(b.height), l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom), inView: inside(b), reachable: hit ? (hit === e || e.contains(hit)) : false };
    };
    return { vw: innerWidth, vh: innerHeight, shown: document.getElementById('sleepPill').classList.contains('show'), pill: one('sleepPill'), go: one('sleepPillGo'), plus: one('sleepPillPlus'), off: one('sleepPillOff') };
  });
  const rows = [];
  const check = async (w, h, label) => {
    await load(w, h);
    await armAndClose();
    const stable = await settle();
    const m = await read();
    assert.ok(m.shown, label + ': the floating pill is up with the dock closed');
    assert.ok(stable, label + ': the pill held still for four readings');
    assert.equal(m.vw, w, label + ': the viewport is ' + w + ' CSS px wide (' + m.vw + ')');
    assert.ok(m.pill.inView, label + ': the pill is inside the viewport (' + JSON.stringify(m.pill) + ')');
    for (const [name, v] of [['the countdown button', m.go], ['+10 min', m.plus], ['the X', m.off]]) {
      assert.ok(v, label + ': ' + name + ' is there');
      assert.ok(v.w >= 44 && v.h >= 44, label + ': ' + name + ' meets the 44x44 floor the app sets for it under Big tap (' + v.w + 'x' + v.h + ')');
      assert.ok(v.inView, label + ': ' + name + ' is on screen (' + JSON.stringify(v) + ')');
      assert.ok(v.reachable, label + ': ' + name + ' wins the hit test at its centre (' + JSON.stringify(v) + ')');
    }
    rows.push(label + ': pill ' + m.pill.w + 'x' + m.pill.h + ' at ' + m.pill.l + '..' + m.pill.r + ', countdown ' + m.go.w + 'x' + m.go.h + ', +10 ' + m.plus.w + 'x' + m.plus.h + ', X ' + m.off.w + 'x' + m.off.h + ' - all 44x44 or better');
  };
  await check(320, 568, '320x568');
  await check(160, 284, '160x284 at 200% zoom');
  assert.deepEqual((errors || []).filter(e => /error/i.test(String(e))), [], 'no page errors');
  console.log('PASS the sleep pill\'s controls meet the tap floor\n  ' + rows.join('\n  '));
});
