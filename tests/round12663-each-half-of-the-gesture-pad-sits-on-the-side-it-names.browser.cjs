// Round 12663 (worker 8): the gesture pad reads its side from the tap's x - app-1, "var side = (e.clientX - r.left) <
// r.width / 2 ? 'left' : 'right'" - so each half's label has to sit on the half it names.
// Round 10036 fixed the labels being cut at a large default by giving every label the pad's full width, which put both
// halves' words in the middle: at a 32px default on 360x640 the two labels are 222 wide and centred, so the visible
// "+10s" sits across the pad's middle and a person tapping it taps the left half and gets -10s.
// This round puts the halves back at 50% each, side by side, and keeps only the middle hint at full width.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await c.route('**youtube-nocookie.com/embed/**', (route) => route.fulfill({ status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");if(++n>=6)clearInterval(t);},300);</script>' }));
  const read = () => p.evaluate(() => {
    const pad = document.getElementById('gesturePad'), r = pad.getBoundingClientRect();
    const mid = r.left + r.width / 2;
    const box = (id) => { const e = document.getElementById(id); if (!e) return null; const b = e.getBoundingClientRect();
      return { id, left: Math.round(b.left), right: Math.round(b.right), top: Math.round(b.top), cx: Math.round((b.left + b.right) / 2), w: Math.round(b.width), h: Math.round(b.height) }; };
    return { pad: { left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) }, mid: Math.round(mid),
      scroll: pad.scrollWidth, client: pad.clientWidth, left: box('gpLeft'), right: box('gpRight'), hint: box('gp-vol'),
      seek: Number(document.getElementById('seek').value) };
  });
  const settle = async () => { let prev = '', same = 0, m = null; for (let i = 0; i < 12 && same < 2; i++) { await p.waitForTimeout(300); m = await read(); const sig = JSON.stringify(m); if (sig === prev) same++; else { same = 0; prev = sig; } } return m; };
  // the app says what it did in #gpFlash ("+10s" / "-10s") and in #gpMsg ("Forward 10 seconds, now at ..."), which is the
  // observable of which side the pad computed - the seek input itself is fed by the YouTube stub and never moves here.
  // Mouse pointer events, not synthetic touch: two touchStarts in a row leave two pointer ids in the pad's own
  // multi-touch guard, which then declines the gesture (measured - the flash stayed empty until this changed).
  // Round 16210 (w2): the two taps go out inside one page call, the way the pad's own driver sends them. Two CDP mouse presses
  // from here are two Node round trips apart, and on a loaded page the browser read the second press as a repeat: the pad
  // was measured receiving pointerdown, pointerup, click and then a bare pointerup with no pointerdown - one tap, so a
  // double-tap window of 350 ms of the app's own clock never opened, and the pad said nothing. One pointerId, paired
  // down/up, twice, keeps the pad's own multi-touch guard quiet and the gap at zero.
  const tapTwice = async (x, y) => {
    const said = await p.evaluate(([x, y]) => {
      const pad = document.getElementById('gesturePad');
      const mk = (t, b) => new PointerEvent(t, { bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, buttons: b, clientX: x, clientY: y });
      for (let i = 0; i < 2; i++) { pad.dispatchEvent(mk('pointerdown', 1)); pad.dispatchEvent(mk('pointerup', 0)); }
      return { flash: (document.getElementById('gpFlash') || {}).textContent || '', msg: (document.getElementById('gpMsg') || {}).textContent || '' };
    }, [x, y]);
    await p.waitForTimeout(700);
    return said;
  };
  for (const fs of [32, 16]) {
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: fs, fixed: fs } });
    await p.setViewportSize({ width: 360, height: 640 });
    await boot(); await p.waitForTimeout(600);
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'); await p.click('#loadBtn');
    await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 9000 });
    await p.waitForTimeout(1000);
    // raise the pad clear of the dock, repeating the scroll because the page drifts back to the player
    let m = null;
    for (let i = 0; i < 10; i++) { await p.evaluate(() => { const g = document.getElementById('gesturePad'); window.scrollTo({ top: g.getBoundingClientRect().top + window.scrollY - 40, behavior: 'instant' }); }); await p.waitForTimeout(300); }
    m = await settle();
    assert.ok(m.scroll <= m.client + 1, 'the pad still holds its labels at ' + fs + 'px (content ' + m.scroll + ' of ' + m.client + ')');
    assert.ok(m.left.cx < m.mid - 4, 'the -10s label sits on the left half at ' + fs + 'px (its centre is at ' + m.left.cx + ', the pad\'s middle at ' + m.mid + ')');
    assert.ok(m.right.cx > m.mid + 4, 'the +10s label sits on the right half at ' + fs + 'px (its centre is at ' + m.right.cx + ', the pad\'s middle at ' + m.mid + ')');
    // and the app agrees: a double-tap on the +10s label seeks forward, one on the -10s label seeks back
    const right = await tapTwice(m.right.cx, m.right.top + Math.round(m.right.h / 2));
    assert.ok(/\+\s*\d+s/.test(right.flash), 'a double-tap on the +10s label goes forward at ' + fs + 'px (the pad said "' + right.flash + '" / "' + right.msg + '")');
    const left = await tapTwice(m.left.cx, m.left.top + Math.round(m.left.h / 2));
    assert.ok(/-\s*\d+s/.test(left.flash), 'a double-tap on the -10s label goes back at ' + fs + 'px (the pad said "' + left.flash + '" / "' + left.msg + '")');
    console.log('PASS at ' + fs + 'px: labels at ' + m.left.cx + ' and ' + m.right.cx + ' around a middle of ' + m.mid + '; the +10s tap said "' + right.flash + '", the -10s tap said "' + left.flash + '"');
  }
});
