// Round 13016 (worker 8): the note that confirms the snap is placed by a bottom calculation that adds the dock's
// height, which is right only while the card is at a bottom corner. With the card dragged to a top corner the note
// landed inside the card: measured at 360x640 after a drag to the top left, card 8..426, note 136..208, 94% of the
// note over the card at z-index 9500 - the confirmation covering the video and the title of the thing it confirms.
// Asserted: with the card at a top corner the note shares no area with it and stays on screen, and with the card at
// the bottom the note still sits above the card as before.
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
  await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 30000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { window.scrollTo({ top: Math.round(document.documentElement.scrollHeight * 0.5), behavior: 'instant' }); window.dispatchEvent(new Event('scroll')); });
  await p.waitForFunction(() => document.getElementById('playerDock').classList.contains('is-mini'), null, { timeout: 6000 });
  await p.waitForTimeout(1200);
  const read = () => p.evaluate(() => {
    const d = document.getElementById('playerDock'), t = document.getElementById('vpToast');
    const db = d.getBoundingClientRect(), tb = t.getBoundingClientRect();
    const ox = Math.max(0, Math.min(db.right, tb.right) - Math.max(db.left, tb.left));
    const oy = Math.max(0, Math.min(db.bottom, tb.bottom) - Math.max(db.top, tb.top));
    return { shown: t.classList.contains('show'), dock: { t: Math.round(db.top), b: Math.round(db.bottom) },
      note: { t: Math.round(tb.top), b: Math.round(tb.bottom) }, overlap: Math.round(ox * oy),
      onScreen: tb.top >= 0 && tb.bottom <= window.innerHeight, vh: window.innerHeight };
  });
  const drag = async (fx, fy) => {
    const g = await p.evaluate(() => { const e = document.getElementById('miniGrip302'); const b = e.getBoundingClientRect(); return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) }; });
    const to = await p.evaluate(([fx, fy]) => ({ x: Math.round(window.innerWidth * fx), y: Math.round(window.innerHeight * fy) }), [fx, fy]);
    await p.mouse.move(g.x, g.y); await p.mouse.down();
    for (let i = 1; i <= 6; i++) { await p.mouse.move(g.x + (to.x - g.x) * i / 6, g.y + (to.y - g.y) * i / 6); await p.waitForTimeout(60); }
    await p.mouse.up(); await p.waitForTimeout(400);
    return read();
  };
  const top = await drag(0.12, 0.08);
  assert.ok(top.shown, 'the snap note did not appear after the drag');
  assert.ok(top.dock.t < 100, 'the card is not at the top after the drag (top ' + top.dock.t + ')');
  assert.ok(top.onScreen, 'top corner: the note left the screen - ' + top.note.t + '..' + top.note.b + ' in a ' + top.vh + ' tall viewport');
  assert.equal(top.overlap, 0, 'top corner: the note covers the card it confirms - note ' + top.note.t + '..' + top.note.b + ' against a card at ' + top.dock.t + '..' + top.dock.b + ', ' + top.overlap + 'px2 shared');
  const bottom = await drag(0.12, 0.95);
  assert.ok(bottom.dock.t > 100, 'the card did not go back to the bottom (top ' + bottom.dock.t + ')');
  assert.equal(bottom.overlap, 0, 'bottom corner: the note now covers the card - note ' + bottom.note.t + '..' + bottom.note.b + ' against a card at ' + bottom.dock.t + '..' + bottom.dock.b);
  console.log('PASS top    ' + JSON.stringify(top));
  console.log('PASS bottom ' + JSON.stringify(bottom));
});
