// Round 13035 (worker 8): with a sleep timer running and the card dragged to a top corner, the foot of the screen is
// free but two things still landed on the card. The pill is lifted by max(pill-kb + 8, min(38 + safe + --vp-dock-h,
// 100dvh - 66)), and the note that has to clear the pill adds the dock height as well. Measured at 360x640 after a
// drag to the top left: pill 130..184 inside a card at 8..426 (16423px2 shared), and the note back over the video too,
// because the pill-and-note rule outranks 13016's by two ids.
// Asserted: at a top corner the pill sits at the foot and shares no area with the card, the note shares no area with
// the card and none with the pill, and the bottom corner keeps the old placement.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  await c.route('**youtube-nocookie.com/embed/**', (route) => route.fulfill({ status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");if(++n>=6)clearInterval(t);},300);</script>' }));
  await p.setViewportSize({ width: 360, height: 640 });
  await boot(); await p.waitForTimeout(500);
  await p.evaluate(() => { try { localStorage.removeItem('vp-mini-corner.v1'); localStorage.removeItem('vp-mini-side.v1'); } catch (e) {} });
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 9000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const chips = document.querySelectorAll('#sleepChips button, #sleepChips .chip');
    for (const b of chips) { if (/10|min/i.test((b.textContent || '').trim())) { b.click(); return; } } });
  await p.waitForTimeout(700);
  await p.evaluate(() => { window.scrollTo({ top: Math.round(document.documentElement.scrollHeight * 0.5), behavior: 'instant' }); window.dispatchEvent(new Event('scroll')); });
  await p.waitForFunction(() => document.getElementById('playerDock').classList.contains('is-mini'), null, { timeout: 6000 });
  await p.waitForTimeout(1400);
  const read = () => p.evaluate(() => {
    const d = document.getElementById('playerDock'), pl = document.getElementById('sleepPill'), t = document.getElementById('vpToast');
    const db = d.getBoundingClientRect(), pb = pl.getBoundingClientRect(), tb = t.getBoundingClientRect();
    const shared = (a, b) => Math.round(Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)));
    return { dock: { t: Math.round(db.top), b: Math.round(db.bottom) }, pill: { t: Math.round(pb.top), b: Math.round(pb.bottom) },
      note: { t: Math.round(tb.top), b: Math.round(tb.bottom) }, noteShown: t.classList.contains('show'),
      pillOverDock: shared(pb, db), noteOverDock: shared(tb, db), noteOverPill: shared(tb, pb),
      pillGapFromFoot: Math.round(window.innerHeight - pb.bottom), vh: window.innerHeight };
  });
  const bottom = await read();
  assert.equal(bottom.pillOverDock, 0, 'bottom corner: the pill already covers the card - pill ' + bottom.pill.t + '..' + bottom.pill.b + ' against a card at ' + bottom.dock.t + '..' + bottom.dock.b);
  const g = await p.evaluate(() => { const e = document.getElementById('miniGrip302'); const b = e.getBoundingClientRect(); return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) }; });
  const to = await p.evaluate(() => ({ x: Math.round(window.innerWidth * 0.12), y: Math.round(window.innerHeight * 0.08) }));
  await p.mouse.move(g.x, g.y); await p.mouse.down();
  for (let i = 1; i <= 6; i++) { await p.mouse.move(g.x + (to.x - g.x) * i / 6, g.y + (to.y - g.y) * i / 6); await p.waitForTimeout(60); }
  await p.mouse.up(); await p.waitForTimeout(900);
  const top = await read();
  assert.ok(top.dock.t < 100, 'the card is not at the top after the drag (top ' + top.dock.t + ')');
  assert.equal(top.pillOverDock, 0, 'top corner: the pill covers the card - pill ' + top.pill.t + '..' + top.pill.b + ' against a card at ' + top.dock.t + '..' + top.dock.b + ', ' + top.pillOverDock + 'px2 shared');
  assert.ok(top.pillGapFromFoot <= 70, 'top corner: the pill is not at the foot - ' + top.pillGapFromFoot + 'px from the bottom of a ' + top.vh + ' tall screen');
  assert.equal(top.noteShown, true, 'the drag must raise the note this case measures - it did not, so the two '
    + 'overlap assertions below would never run: ' + JSON.stringify(top));
  if (top.noteShown) {
    assert.equal(top.noteOverDock, 0, 'top corner: the note covers the card - note ' + top.note.t + '..' + top.note.b + ' against a card at ' + top.dock.t + '..' + top.dock.b + ', ' + top.noteOverDock + 'px2 shared');
    assert.equal(top.noteOverPill, 0, 'top corner: the note covers the pill - note ' + top.note.t + '..' + top.note.b + ' against a pill at ' + top.pill.t + '..' + top.pill.b);
  }
  console.log('PASS bottom ' + JSON.stringify(bottom));
  console.log('PASS top    ' + JSON.stringify(top));
});
