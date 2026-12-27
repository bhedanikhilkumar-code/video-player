// Round 8712: at 200% zoom the sleep timer's sheet is 124x252, and its four chips stacked in one column made
// the content 391px tall. Opening it therefore scrolled it 141px to bring the focused chip into view, so the
// heading and the remaining time were already above the sheet's top edge when the person looked - the sheet
// opened on "the four buttons" with no title and no time left showing.
// Below 200px the chips now sit two to a row with the type one step down, so the sheet opens at scrollTop 0
// with its heading, its remaining time and all four chips inside its own box.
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
  const clickChip = async (ms) => { await p.evaluate(() => { const b = document.getElementById('miniSleepBtn304'); if (b) b.click(); }); await p.waitForTimeout(ms || 900); };
  // The page never goes quiet (6,860 mutations in 60s), so a position is taken once four readings in a row
  // agree rather than after a mutation-free window - the same substitute the rest of this lane uses.
  const settle = async () => {
    const snap = () => p.evaluate(() => {
      const ids = ['miniSleepSheet3390','miniSleepMinus3390','miniSleepPlus3390','miniSleepOff3390','miniSleepClose3390'];
      return ids.map(id => { const e = document.getElementById(id); if (!e) return ''; const b = e.getBoundingClientRect(); return [Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height)].join(','); }).join('|');
    });
    let last = null, same = 0;
    for (let i = 0; i < 40 && same < 4; i++) { const s = await snap(); if (s === last) same++; else { same = 0; last = s; } await p.waitForTimeout(90); }
    return same >= 4;
  };
  const rows = [];

  // ---- 200% zoom: the sheet opens showing what it is and how much time is left ----
  await load(160, 284);
  await openMini();
  await clickChip(1200);   // arm 15 minutes - the timer moves into the chip
  await clickChip(900);    // open the chip's sheet
  const stable = await settle();
  const sheet = await p.evaluate(() => {
    const s = document.getElementById('miniSleepSheet3390');
    const box = s.getBoundingClientRect();
    const inside = (r) => r.top >= box.top - 0.5 && r.bottom <= box.bottom + 0.5 && r.left >= box.left - 0.5 && r.right <= box.right + 0.5;
    const one = (id) => {
      const e = document.getElementById(id); const r = e.getBoundingClientRect();
      const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
      return { id, text: (e.textContent || '').trim(), w: Math.round(r.width), h: Math.round(r.height),
        inside: inside(r), reachable: hit ? (hit === e || e.contains(hit)) : false,
        hitId: hit ? (hit.id || hit.className || hit.tagName).toString().slice(0, 24) : null,
        clipped: e.scrollWidth > e.clientWidth + 1, sw: e.scrollWidth, cw: e.clientWidth };
    };
    const title = one('miniSleepTitle3390'), rem = one('miniSleepRemaining3390');
    const chips = ['miniSleepMinus3390','miniSleepPlus3390','miniSleepOff3390','miniSleepClose3390'].map(one);
    return { open: s.open, scrollTop: s.scrollTop, sh: s.scrollHeight, ch: s.clientHeight,
      box: { w: Math.round(box.width), h: Math.round(box.height), top: Math.round(box.top), bottom: Math.round(box.bottom), insideViewport: box.top >= -0.5 && box.bottom <= innerHeight + 0.5 },
      title, rem, chips, vw: innerWidth };
  });
  assert.ok(stable, 'the sheet held still for four readings before it was measured');
  assert.equal(sheet.vw, 160, 'the viewport is 160 CSS px wide (' + sheet.vw + ')');
  assert.ok(sheet.open, 'the chip opens the sleep sheet at this width');
  assert.equal(sheet.scrollTop, 0, 'the sheet opens at its own top, not scrolled to a chip (' + sheet.scrollTop + ')');
  assert.ok(sheet.sh <= sheet.ch + 1, 'the sheet\'s content fits its box (' + sheet.sh + ' in ' + sheet.ch + ')');
  assert.ok(sheet.box.insideViewport, 'the sheet is wholly on screen (' + JSON.stringify(sheet.box) + ')');
  assert.equal(sheet.title.text, 'Sleep timer', 'the heading is there (' + sheet.title.text + ')');
  assert.ok(sheet.title.inside, 'the heading is inside the sheet\'s own box (' + JSON.stringify(sheet.title) + ')');
  assert.match(sheet.rem.text, /Pauses|\d+:\d\d/, 'the remaining time is there (' + sheet.rem.text + ')');
  assert.ok(sheet.rem.inside, 'and it is inside the sheet\'s own box (' + JSON.stringify(sheet.rem) + ')');
  for (const chip of sheet.chips) {
    assert.ok(chip.h >= 44, chip.id + ': the chip is at least 44px tall (' + chip.h + ')');
    assert.ok(chip.inside, chip.id + ': the chip is inside the sheet\'s own box (' + JSON.stringify(chip) + ')');
    assert.ok(chip.reachable, chip.id + ': the chip is the thing under its own centre (' + chip.hitId + ')');
    assert.equal(chip.clipped, false, chip.id + ': its label is not cut off (' + chip.sw + ' in ' + chip.cw + ')');
  }
  rows.push('160x284: sheet ' + sheet.box.w + 'x' + sheet.box.h + ' at top ' + sheet.box.top + ', scrollTop ' + sheet.scrollTop + ', content ' + sheet.sh + ' in ' + sheet.ch + ', heading "' + sheet.title.text + '", time "' + sheet.rem.text + '", four chips ' + sheet.chips.map(x => x.w + 'x' + x.h).join(' '));

  // Close closes it
  const closed = await p.evaluate(async () => {
    document.getElementById('miniSleepClose3390').click();
    await new Promise(r => setTimeout(r, 500));
    return document.getElementById('miniSleepSheet3390').open;
  });
  assert.equal(closed, false, 'Close closes the sheet');

  // Off, from the same sheet, still cancels
  const off = await p.evaluate(async () => {
    document.getElementById('miniSleepBtn304').click();
    await new Promise(r => setTimeout(r, 600));
    const o = document.getElementById('miniSleepOff3390');
    o.click();
    await new Promise(r => setTimeout(r, 700));
    return { open: document.getElementById('miniSleepSheet3390').open, chip: (document.getElementById('miniSleepBtn304').textContent || '').trim() };
  });
  assert.equal(off.open, false, 'Off closes the sheet');
  assert.ok(!/\d+:\d\d/.test(off.chip), 'and cancelling clears the countdown (' + off.chip + ')');
  rows.push('160x284: Close closes, Off cancels to "' + off.chip + '"');

  // ---- the wider sizes keep the tap-through cycle and never open the sheet ----
  for (const [w, h] of [[320, 568], [390, 844]]) {
    await load(w, h);
    await openMini();
    await clickChip(1200);
    const one = await p.evaluate(() => ({ chip: (document.getElementById('miniSleepBtn304').textContent || '').trim(), open: document.getElementById('miniSleepSheet3390').open }));
    await clickChip(900);
    const two = await p.evaluate(() => ({ chip: (document.getElementById('miniSleepBtn304').textContent || '').trim(), open: document.getElementById('miniSleepSheet3390').open }));
    assert.equal(one.open, false, w + 'x' + h + ': the chip cycles a preset instead of opening a sheet (' + one.chip + ')');
    assert.equal(two.open, false, w + 'x' + h + ': and the next tap cycles again (' + two.chip + ')');
    assert.match(one.chip, /min|Sleep: off/, w + 'x' + h + ': the chip reads its preset after the tap (' + one.chip + ')');
    assert.notEqual(two.chip, one.chip, w + 'x' + h + ': and the next tap still moves the timer on (' + one.chip + ' -> ' + two.chip + ')');
    rows.push(w + 'x' + h + ': chip cycles "' + one.chip + '" -> "' + two.chip + '", no sheet');
  }
  assert.deepEqual((errors || []).filter(e => /error/i.test(String(e))), [], 'no page errors');
  console.log('PASS the narrow sleep sheet opens on its own heading\n  ' + rows.join('\n  '));
});
