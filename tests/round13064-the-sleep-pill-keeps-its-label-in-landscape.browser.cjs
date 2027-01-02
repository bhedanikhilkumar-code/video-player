// Round 13064 (worker 8): the sleep pill is the note's twin - its max-width comes from the same 100vw minus the dock
// minus 44 minus both side insets formula, so on a short landscape phone it collapsed the same way. Measured on the base
// at 568x320 with the dock dragged to a top left corner and a timer running: plain pill 534..556 x 97..282, 22 wide with
// max-width 4px, its label 46 wide painting out to 572 and both 44px controls out to 589 against a pill that ends at 556;
// with 47/47/21 insets pill 487..509 x 76..261, max-width 0, label and controls out to 525 and 542 against a pill ending
// at 509. A control nobody can read or hit.
// Asserted: at a top corner on a short landscape screen the pill's label has a readable width, nothing inside the pill
// paints outside the pill's own box, and the pill stays inside both side insets and above the bottom one.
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
    const to = await p.evaluate(() => ({ x: Math.round(window.innerWidth * 0.12), y: Math.round(window.innerHeight * 0.08) }));
    await p.mouse.move(g.x, g.y); await p.mouse.down();
    for (let i = 1; i <= 6; i++) { await p.mouse.move(g.x + (to.x - g.x) * i / 6, g.y + (to.y - g.y) * i / 6); await p.waitForTimeout(60); }
    await p.mouse.up(); await p.waitForTimeout(700);
    const m = await p.evaluate(() => {
      const box = (e) => { const b = e.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
      const pl = document.getElementById('sleepPill');
      const pb = box(pl);
      const label = Array.from(pl.querySelectorAll('span')).filter((e) => /Pauses in/.test(e.textContent || ''));
      const kids = Array.from(pl.querySelectorAll('*')).map((e) => ({ id: e.id || e.tagName, box: box(e) }));
      const escapes = kids.filter((k) => k.box.l < pb.l - 1 || k.box.r > pb.r + 1 || k.box.t < pb.t - 1 || k.box.b > pb.b + 1).map((k) => k.id);
      return { vw: innerWidth, vh: innerHeight, shown: pl.classList.contains('show'), pill: pb, maxWidth: getComputedStyle(pl).maxWidth,
        label: label.length ? { cw: label[0].clientWidth, sw: label[0].scrollWidth, text: (label[0].textContent || '').trim() } : null, escapes };
    });
    assert.ok(m.shown, name + ': the pill is not showing, so nothing was measured');
    assert.ok(m.label, name + ': the pill has no countdown label to measure');
    assert.ok(m.label.cw >= 120, name + ': the pill label has no readable width - text box ' + m.label.cw + 'px of ' + m.label.sw + ' in a pill ' + m.pill.w + ' wide (max-width ' + m.maxWidth + ')');
    assert.deepEqual(m.escapes, [], name + ': ' + m.escapes.length + ' thing(s) inside the pill paint outside its own box - ' + JSON.stringify(m.escapes) + ' against a pill ' + m.pill.w + ' wide');
    assert.ok(m.pill.l >= insets.left - 1, name + ': the pill runs into the left inset - left ' + m.pill.l + ' against ' + insets.left);
    assert.ok(m.pill.r <= m.vw - insets.right + 1, name + ': the pill runs into the right inset - right ' + m.pill.r + ' against ' + (m.vw - insets.right));
    assert.ok(m.pill.b <= m.vh - insets.bottom + 1, name + ': the pill runs under the bottom inset - bottom ' + m.pill.b + ' against ' + (m.vh - insets.bottom));
    console.log('PASS ' + name + ' ' + JSON.stringify(m));
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: 0, left: 0, right: 0 } });
  }
});
