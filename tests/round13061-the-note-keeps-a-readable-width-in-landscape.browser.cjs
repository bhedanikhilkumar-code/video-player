// Round 13061 (worker 8): on a short landscape phone the dock takes nearly the whole width, so the note's
// beside-the-dock width - 100vw minus the dock, minus 44, minus both side insets - goes to 4px, and to zero once a
// notch's side insets are counted. The note then measured 34 wide and 296 tall with its text box 0 wide: a sliver with
// a close button and no words, and with the insets its top sat 9px above the screen. Measured on the base at 568x320
// with the dock dragged to the top left: plain note {l:522,t:12,w:34,h:300}, text {sw:12,cw:0}; with insets 47/47/21
// note {l:475,t:-9,w:34,h:300}, text {cw:0}.
// Asserted: with the dock at a top corner on a short landscape screen the note's text gets a readable width, and the
// note's box stays on screen inside both side insets and above the bottom one.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  await c.route('**youtube-nocookie.com/embed/**', (route) => route.fulfill({ status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");if(++n>=6)clearInterval(t);},300);</script>' }));
  const profiles = [
    { name: 'plain', insets: { top: 0, bottom: 0, left: 0, right: 0 } },
    { name: 'notch 47/47/21', insets: { top: 0, bottom: 21, left: 47, right: 47 } },
  ];
  for (const { name, insets } of profiles) {
    await p.setViewportSize({ width: 568, height: 320 });
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets });
    await boot(); await p.waitForTimeout(500);
    await p.evaluate(() => { try { localStorage.removeItem('vp-mini-corner.v1'); localStorage.removeItem('vp-mini-side.v1'); } catch (e) {} });
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    await p.click('#loadBtn');
    await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 30000 });
    await p.waitForTimeout(1200);
    await p.evaluate(() => { window.scrollTo({ top: Math.round(document.documentElement.scrollHeight * 0.5), behavior: 'instant' }); window.dispatchEvent(new Event('scroll')); });
    await p.waitForFunction(() => document.getElementById('playerDock').classList.contains('is-mini'), null, { timeout: 6000 });
    await p.waitForTimeout(1200);
    const g = await p.evaluate(() => { const e = document.getElementById('miniGrip302'); const b = e.getBoundingClientRect(); return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) }; });
    const to = await p.evaluate(() => ({ x: Math.round(window.innerWidth * 0.12), y: Math.round(window.innerHeight * 0.08) }));
    await p.mouse.move(g.x, g.y); await p.mouse.down();
    for (let i = 1; i <= 6; i++) { await p.mouse.move(g.x + (to.x - g.x) * i / 6, g.y + (to.y - g.y) * i / 6); await p.waitForTimeout(60); }
    await p.mouse.up(); await p.waitForTimeout(400);
    const m = await p.evaluate(() => {
      const t = document.getElementById('vpToast'), s = t.querySelector('.vp-toast-text3391');
      const b = t.getBoundingClientRect(), sb = s ? s.getBoundingClientRect() : null;
      const d = document.getElementById('playerDock').getBoundingClientRect();
      return { vw: window.innerWidth, vh: window.innerHeight, shown: t.classList.contains('show'),
        note: { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) },
        text: sb ? { w: Math.round(sb.width), sw: s.scrollWidth, cw: s.clientWidth, txt: (s.textContent || '').trim() } : null,
        dock: { l: Math.round(d.left), t: Math.round(d.top), r: Math.round(d.right), b: Math.round(d.bottom) },
        corner: document.documentElement.className.split(/\s+/).filter((x) => /^mini-c-/.test(x)).join(' ') };
    });
    assert.ok(m.shown, name + ': the note is not showing, so nothing was measured');
    assert.ok(/mini-c-t/.test(m.corner), name + ': the dock is not at a top corner after the drag (' + m.corner + ')');
    assert.ok(m.text && m.text.cw >= 120, name + ': the note has no readable width - text box ' + (m.text && m.text.cw) + 'px of ' + (m.text && m.text.sw) + ' in a note ' + m.note.w + ' wide');
    assert.ok(m.note.t >= insets.top, name + ': the note runs off the top of the screen - top ' + m.note.t);
    assert.ok(m.note.l >= insets.left - 1, name + ': the note runs into the left inset - left ' + m.note.l + ' against ' + insets.left);
    assert.ok(m.note.r <= m.vw - insets.right + 1, name + ': the note runs into the right inset - right ' + m.note.r + ' against ' + (m.vw - insets.right));
    assert.ok(m.note.b <= m.vh - insets.bottom + 1, name + ': the note runs under the bottom inset - bottom ' + m.note.b + ' against ' + (m.vh - insets.bottom));
    console.log('PASS ' + name + ' ' + JSON.stringify(m));
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: 0, left: 0, right: 0 } });
  }
});
