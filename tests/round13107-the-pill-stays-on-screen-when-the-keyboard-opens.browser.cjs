// Round 13107 (worker 8): 13089 put the pill in the strip above the dock at a bottom corner, and that rule added the
// keyboard height to the dock height. At a bottom corner the keyboard does not move the dock - measured 110..304 with
// the keyboard open and closed alike - so the sum put the band at bottom 374 on a 320 tall screen: measured at 568x320
// with the dock at the bottom left and a timer running, the pill was at -108..-54, entirely off the top of the screen,
// while the same corner with the keyboard closed read 12..556 x 52..106. The top corner is the control: its band sits
// at the keyboard's own top edge (98..152 with a 160px keyboard) and stays on screen, though it overlaps the dock there
// because a 144 tall dock and a 54 tall band cannot both fit above a 160px keyboard - that is a measured limit, not
// this round's defect.
// Asserted: with the keyboard closed and open, at both corners, the pill is fully on screen, its label keeps a readable
// width and nothing inside it paints outside its box; and at a bottom corner it stays clear of the dock in both states.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  await c.route('**youtube-nocookie.com/embed/**', (route) => route.fulfill({ status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");if(++n>=6)clearInterval(t);},300);</script>' }));
  for (const [cornerName, fy] of [['top', 0.06], ['bottom', 0.95]]) {
    await p.setViewportSize({ width: 568, height: 320 });
    await boot(); await p.waitForTimeout(500);
    await p.evaluate(() => { try { localStorage.removeItem('vp-mini-corner.v1'); localStorage.removeItem('vp-mini-side.v1'); } catch (e) {} });
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    await p.click('#loadBtn');
    await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 30000 });
    await p.waitForTimeout(1200);
    await p.evaluate(() => { window.scrollTo({ top: Math.round(document.documentElement.scrollHeight * 0.5), behavior: 'instant' }); window.dispatchEvent(new Event('scroll')); });
    await p.waitForFunction(() => document.getElementById('playerDock').classList.contains('is-mini'), null, { timeout: 6000 });
    await p.waitForTimeout(1200);
    await p.evaluate(() => { const b = document.getElementById('miniSleepBtn304'); if (b) b.click(); });
    await p.waitForTimeout(900);
    const g = await p.evaluate(() => { const e = document.getElementById('miniGrip302'); const b = e.getBoundingClientRect(); return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) }; });
    const to = await p.evaluate((fy) => ({ x: Math.round(window.innerWidth * 0.12), y: Math.round(window.innerHeight * fy) }), fy);
    await p.mouse.move(g.x, g.y); await p.mouse.down();
    for (let i = 1; i <= 6; i++) { await p.mouse.move(g.x + (to.x - g.x) * i / 6, g.y + (to.y - g.y) * i / 6); await p.waitForTimeout(60); }
    await p.mouse.up(); await p.waitForTimeout(700);
    const read = () => p.evaluate(() => {
      const box = (e) => { const b = e.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
      const pl = document.getElementById('sleepPill'), d = document.getElementById('playerDock');
      const pb = box(pl), db = box(d);
      const label = Array.from(pl.querySelectorAll('span')).filter((e) => /Pauses in/.test(e.textContent || ''));
      const kids = Array.from(pl.querySelectorAll('*')).map((e) => ({ id: e.id || e.tagName, box: box(e) }));
      const kb = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--vp-kb')) || 0;
      return { vw: innerWidth, vh: innerHeight, kb, corner: document.documentElement.className.split(/\s+/).filter((x) => /^mini-c-/.test(x)).join(' '),
        pill: pb, dock: db, label: label.length ? { cw: label[0].clientWidth, sw: label[0].scrollWidth } : null,
        onScreen: pb.t >= 0 && pb.b <= innerHeight && pb.l >= 0 && pb.r <= innerWidth,
        behindDock: pb.t < db.b && pb.b > db.t && pb.l < db.r && pb.r > db.l,
        escapes: kids.filter((k) => k.box.l < pb.l - 1 || k.box.r > pb.r + 1 || k.box.t < pb.t - 1 || k.box.b > pb.b + 1).map((k) => k.id) };
    });
    const closed = await read();
    await p.evaluate(() => { const vv = window.visualViewport; try { Object.defineProperty(vv, 'height', { configurable: true, get: () => window.innerHeight - 160 }); } catch (e) {} vv.dispatchEvent(new Event('resize')); window.dispatchEvent(new Event('resize')); });
    await p.waitForTimeout(900);
    const open = await read();
    for (const [state, m] of [['keyboard closed', closed], ['keyboard open', open]]) {
      assert.ok(m.label && m.label.cw >= 120, cornerName + ' ' + state + ': the pill label has no readable width - ' + (m.label && m.label.cw) + 'px in a pill ' + m.pill.w + ' wide');
      assert.ok(m.onScreen, cornerName + ' ' + state + ': the pill is not fully on screen - ' + JSON.stringify(m.pill) + ' in a ' + m.vw + 'x' + m.vh + ' viewport');
      assert.deepEqual(m.escapes, [], cornerName + ' ' + state + ': ' + m.escapes.length + ' thing(s) inside the pill paint outside its box - ' + JSON.stringify(m.escapes));
      if (cornerName === 'bottom') assert.ok(!m.behindDock, 'bottom ' + state + ': the pill sits behind the dock - pill ' + JSON.stringify(m.pill) + ' against dock ' + JSON.stringify(m.dock));
    }
    assert.ok(open.kb >= 150, cornerName + ': the keyboard did not register (--vp-kb ' + open.kb + ')');
    console.log('PASS ' + cornerName + ' closed ' + JSON.stringify(closed));
    console.log('PASS ' + cornerName + ' open   ' + JSON.stringify(open));
  }
});
