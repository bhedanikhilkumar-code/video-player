// Round 13089 (worker 8): 13061 and 13064 gave the note and the pill a full-width band at a TOP corner only, so a
// bottom corner kept the beside-the-dock width that collapses on a short landscape phone. Measured on the base at
// 568x320 with the dock dragged to the bottom left and a timer running: pill 534..556 x 121..306, 22 wide with a
// max-width of 4px, label 46 wide painting out to 572 and both 44px controls out to 589 - and it sat behind the dock,
// whose box is 16..536 x 110..304 - while the note was 34 wide x 110 tall at 522..556 x 3..113. With 47/47/21 insets
// the pill was 22 wide with max-width 0 and the note 34 wide.
// Asserted: at a bottom corner on a short landscape screen the pill's label has a readable width, nothing inside the
// pill paints outside its box, the note's text has a readable width, and both sit in the strip above the dock inside
// the side insets rather than behind it.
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
    await p.evaluate(() => { const b = document.getElementById('miniSleepBtn304'); if (b) b.click(); });
    await p.waitForTimeout(900);
    const g = await p.evaluate(() => { const e = document.getElementById('miniGrip302'); const b = e.getBoundingClientRect(); return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) }; });
    const to = await p.evaluate(() => ({ x: Math.round(window.innerWidth * 0.12), y: Math.round(window.innerHeight * 0.95) }));
    await p.mouse.move(g.x, g.y); await p.mouse.down();
    for (let i = 1; i <= 6; i++) { await p.mouse.move(g.x + (to.x - g.x) * i / 6, g.y + (to.y - g.y) * i / 6); await p.waitForTimeout(60); }
    await p.mouse.up(); await p.waitForTimeout(700);
    const m = await p.evaluate(() => {
      const box = (e) => { const b = e.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
      const pl = document.getElementById('sleepPill'), t = document.getElementById('vpToast'), d = document.getElementById('playerDock');
      const pb = box(pl);
      const label = Array.from(pl.querySelectorAll('span')).filter((e) => /Pauses in/.test(e.textContent || ''));
      const noteText = t.querySelector('.vp-toast-text3391');
      const kids = Array.from(pl.querySelectorAll('*')).map((e) => ({ id: e.id || e.tagName, box: box(e) }));
      return { vw: innerWidth, vh: innerHeight, corner: document.documentElement.className.split(/\s+/).filter((x) => /^mini-c-/.test(x)).join(' '),
        dock: box(d), pill: pb, maxWidth: getComputedStyle(pl).maxWidth,
        label: label.length ? { cw: label[0].clientWidth, sw: label[0].scrollWidth } : null,
        note: t.classList.contains('show') ? box(t) : null, noteText: noteText ? noteText.clientWidth : null,
        escapes: kids.filter((k) => k.box.l < pb.l - 1 || k.box.r > pb.r + 1 || k.box.t < pb.t - 1 || k.box.b > pb.b + 1).map((k) => k.id) };
    });
    assert.ok(/mini-c-b/.test(m.corner), name + ': the dock is not at a bottom corner after the drag (' + m.corner + ')');
    assert.ok(m.label, name + ': the pill has no countdown label to measure');
    assert.ok(m.label.cw >= 120, name + ': the pill label has no readable width - text box ' + m.label.cw + 'px of ' + m.label.sw + ' in a pill ' + m.pill.w + ' wide (max-width ' + m.maxWidth + ')');
    assert.deepEqual(m.escapes, [], name + ': ' + m.escapes.length + ' thing(s) inside the pill paint outside its own box - ' + JSON.stringify(m.escapes) + ' against a pill ' + m.pill.w + ' wide');
    assert.ok(m.noteText >= 120, name + ': the note has no readable width - text box ' + m.noteText + 'px in a note ' + (m.note && m.note.w) + ' wide');
    assert.ok(m.pill.l >= insets.left - 1 && m.pill.r <= m.vw - insets.right + 1, name + ': the pill runs into a side inset - ' + m.pill.l + '..' + m.pill.r + ' against ' + insets.left + '..' + (m.vw - insets.right));
    assert.ok(m.note && m.note.l >= insets.left - 1 && m.note.r <= m.vw - insets.right + 1, name + ': the note runs into a side inset - ' + (m.note && (m.note.l + '..' + m.note.r)));
    assert.ok(m.pill.b <= m.dock.t + 1, name + ': the pill is behind the dock - pill bottom ' + m.pill.b + ' against the dock top ' + m.dock.t);
    assert.ok(m.note && m.note.b <= m.dock.t + 1, name + ': the note is behind the dock - note bottom ' + (m.note && m.note.b) + ' against the dock top ' + m.dock.t);
    console.log('PASS ' + name + ' ' + JSON.stringify(m));
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: 0, left: 0, right: 0 } });
  }
});
