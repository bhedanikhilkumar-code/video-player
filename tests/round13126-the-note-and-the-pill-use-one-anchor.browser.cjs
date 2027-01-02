// Round 13126 (worker 8): at a top corner the note and the pill were anchored to the foot edge with two different
// numbers from the pair's own bottom-corner placement - the pill at 38px and the note at 38+6 - so on a 320x568 screen,
// where the strip under the card is 568-406 = 162px and the pair needs 170, the note's top edge went 8px under the card:
// measured note 13..307 x 398..470 against a card at 8..312 x 8..406, overlap 8. The same pair at a bottom corner sits
// 30px above the dock and clears, and at 360x640 the same numbers clear by 44. So this is one pair using two different
// anchors rather than a screen with no room - the fix moves the top-corner anchor to 28 (and the note with it to 34, its
// 6px gap kept), which clears at 320 and still clears at 360. Landscape is a genuine no-room-for-both limit and is NOT
// changed here.
// Asserted at both sizes and both corner states: the note and the pill are fully on screen, their text and label keep a
// readable width, nothing inside either paints outside its own box, neither is behind the card, and the note clears the
// pill by a gap.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  await c.route('**youtube-nocookie.com/embed/**', (route) => route.fulfill({ status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");if(++n>=6)clearInterval(t);},300);</script>' }));
  for (const [w, h] of [[320, 568], [360, 640]]) {
    for (const [cornerName, fy] of [['top', 0.06], ['bottom', 0.94]]) {
      await p.setViewportSize({ width: w, height: h });
      await boot(); await p.waitForTimeout(500);
      await p.evaluate(() => { try { localStorage.removeItem('vp-mini-corner.v1'); localStorage.removeItem('vp-mini-side.v1'); } catch (e) {} });
      await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
      await p.click('#loadBtn');
      await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 30000 });
      await p.waitForTimeout(1200);
      await p.evaluate(() => { window.scrollTo({ top: Math.round(document.documentElement.scrollHeight * 0.5), behavior: 'instant' }); window.dispatchEvent(new Event('scroll')); });
      await p.waitForFunction(() => document.getElementById('playerDock').classList.contains('is-mini'), null, { timeout: 6000 });
      await p.waitForTimeout(1200);
      // the timer survives a reload, so only start one when none is running - a second click would switch it off
      await p.evaluate(() => { const pl = document.getElementById('sleepPill'); if (!pl.classList.contains('show')) { const b = document.getElementById('miniSleepBtn304'); if (b) b.click(); } });
      await p.waitForFunction(() => document.getElementById('sleepPill').classList.contains('show'), null, { timeout: 6000 });
      await p.waitForTimeout(900);
      const g = await p.evaluate(() => { const e = document.getElementById('miniGrip302'); const b = e.getBoundingClientRect(); return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) }; });
      const to = await p.evaluate((fy) => ({ x: Math.round(window.innerWidth * 0.12), y: Math.round(window.innerHeight * fy) }), fy);
      await p.mouse.move(g.x, g.y); await p.mouse.down();
      for (let i = 1; i <= 6; i++) { await p.mouse.move(g.x + (to.x - g.x) * i / 6, g.y + (to.y - g.y) * i / 6); await p.waitForTimeout(55); }
      await p.mouse.up(); await p.waitForTimeout(700);
      const m = await p.evaluate(() => {
        const box = (e) => { const b = e.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
        const esc = (el) => { const pb = el.getBoundingClientRect(); return Array.from(el.querySelectorAll('*')).map((e) => ({ id: e.id || e.tagName, b: e.getBoundingClientRect() })).filter((k) => k.b.width && (k.b.left < pb.left - 1 || k.b.right > pb.right + 1 || k.b.top < pb.top - 1 || k.b.bottom > pb.bottom + 1)).map((k) => k.id); };
        const t = document.getElementById('vpToast'), pl = document.getElementById('sleepPill'), d = document.getElementById('playerDock');
        const txt = t.querySelector('.vp-toast-text3391');
        const lab = Array.from(pl.querySelectorAll('span')).filter((e) => /Pauses in/.test(e.textContent || ''));
        const nb = t.classList.contains('show') ? box(t) : null, pb = box(pl), db = box(d);
        const onScreen = (b) => b.t >= 0 && b.b <= innerHeight && b.l >= 0 && b.r <= innerWidth;
        const behind = (b) => b.t < db.b && b.b > db.t && b.l < db.r && b.r > db.l;
        return { vw: innerWidth, vh: innerHeight, corner: document.documentElement.className.split(/\s+/).filter((x) => /^mini-c-/.test(x)).join(' '),
          dock: db, note: nb, noteText: txt ? txt.clientWidth : null, noteOnScreen: nb ? onScreen(nb) : null, noteBehind: nb ? behind(nb) : null, noteEsc: nb ? esc(t) : [],
          pill: pb, pillLabel: lab.length ? lab[0].clientWidth : null, pillOnScreen: onScreen(pb), pillBehind: behind(pb), pillEsc: esc(pl),
          gap: nb ? Math.round(pb.t - nb.b) : null };
      });
      const tag = w + 'x' + h + ' ' + cornerName;
      assert.ok(m.note && m.noteOnScreen, tag + ': the note is not fully on screen - ' + JSON.stringify(m.note));
      assert.ok(m.noteText >= 120, tag + ': the note has no readable width - ' + m.noteText + 'px');
      assert.ok(!m.noteBehind, tag + ': the note is behind the card - note ' + JSON.stringify(m.note) + ' against card ' + JSON.stringify(m.dock));
      assert.deepEqual(m.noteEsc, [], tag + ': ' + m.noteEsc.length + ' thing(s) inside the note paint outside its box - ' + JSON.stringify(m.noteEsc));
      assert.ok(m.pillOnScreen, tag + ': the pill is not fully on screen - ' + JSON.stringify(m.pill));
      assert.ok(m.pillLabel >= 120, tag + ': the pill label has no readable width - ' + m.pillLabel + 'px');
      assert.ok(!m.pillBehind, tag + ': the pill is behind the card - pill ' + JSON.stringify(m.pill) + ' against card ' + JSON.stringify(m.dock));
      assert.deepEqual(m.pillEsc, [], tag + ': ' + m.pillEsc.length + ' thing(s) inside the pill paint outside its box - ' + JSON.stringify(m.pillEsc));
      assert.ok(m.gap >= 4, tag + ': the note and the pill are not separated - gap ' + m.gap);
      console.log('PASS ' + tag + ' ' + JSON.stringify(m));
    }
  }
});
