// Round 8701: the ask card was centred in the visible area with no ceiling on its height, so a card taller
// than the space it had spilled out of both ends. In landscape with the keyboard up the visible area is
// roughly 150px: measured at 568x150 with a 145-character message the card ran from -46px to 197px, the
// message's own top sat at -94px (above the screen, and the backdrop only scrolls further up), and both
// buttons started below the fold. The card now never grows past the visible area and scrolls inside itself,
// with the message keeping at least two lines and the input and button row after it.
// Headless Chromium raises no real keyboard, so the keyboard states are the short viewports it leaves behind.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await p.setViewportSize({ width: 320, height: 568 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  const LONG = 'This will replace the twelve videos already queued with the four you picked from this playlist, and the queue cannot be undone after you confirm.';

  const measure = () => p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    const card = bg.querySelector('.vp-ask-card');
    const msg = bg.querySelector('.vp-ask-msg');
    const snap = () => {
      const c = card.getBoundingClientRect(), m = msg.getBoundingClientRect();
      const btns = Array.from(bg.querySelectorAll('button')).map(b => {
        const r = b.getBoundingClientRect();
        return { t: (b.textContent || '').trim(), inside: r.top >= 0 && r.bottom <= innerHeight && r.width > 0 };
      });
      return {
        cardTop: Math.round(c.top), cardBot: Math.round(c.bottom),
        msgTop: Math.round(m.top), msgBot: Math.round(m.bottom), msgH: Math.round(m.height),
        scrollable: card.scrollHeight - card.clientHeight,
        btnsInside: btns.every(b => b.inside), btns
      };
    };
    card.scrollTop = 0;
    const atTop = snap();
    card.scrollTop = card.scrollHeight;
    const atBot = snap();
    card.scrollTop = 0;
    return { vh: innerHeight, atTop, atBot };
  });

  const open = async (message, okLabel) => {
    await p.setViewportSize({ width: 320, height: 568 });
    await p.waitForTimeout(200);
    await p.evaluate(([m, o]) => { if (m) window.vpAsk(m, '', { okLabel: o }); else window.vpConfirm('Delete this saved frame?', 'Delete'); }, [message, okLabel]);
    await p.waitForTimeout(350);
  };
  const close = async () => {
    await p.evaluate(() => { const b = document.getElementById('vpAskBg'); if (b) b.remove(); });
    await p.waitForTimeout(120);
  };

  // landscape with the keyboard up, portrait with the keyboard up, and both without
  const cases = [
    { name: 'landscape 568x150 (keyboard up)', w: 568, h: 150, long: true },
    { name: 'landscape 568x200 (keyboard up)', w: 568, h: 200, long: true },
    { name: 'portrait 320x200 (keyboard up)', w: 320, h: 200, long: true },
    { name: 'landscape 568x320 (no keyboard)', w: 568, h: 320, long: true },
    { name: 'portrait 320x568 (no keyboard)', w: 320, h: 568, long: true },
    { name: 'confirm 320x180 (keyboard up)', w: 320, h: 180, long: false }
  ];
  const rows = [];
  for (const cs of cases) {
    await open(cs.long ? LONG : null, cs.long ? 'Replace' : null);
    await p.setViewportSize({ width: cs.w, height: cs.h });
    await p.waitForTimeout(450);
    const m = await measure();
    rows.push(cs.name + ' vh=' + m.vh + ' card=' + m.atTop.cardTop + '..' + m.atTop.cardBot +
      ' msg=' + m.atTop.msgTop + '..' + m.atTop.msgBot + ' scroll=' + m.atTop.scrollable +
      ' btnsAtTop=' + m.atTop.btns.map(b => b.t + (b.inside ? '+' : '-')).join(',') +
      ' btnsAtBottom=' + m.atBot.btns.map(b => b.t + (b.inside ? '+' : '-')).join(','));
    // the card never reaches past the screen it is on, in either direction
    assert.ok(m.atTop.cardTop >= 0, cs.name + ': the card top is on the screen (' + m.atTop.cardTop + 'px)');
    assert.ok(m.atTop.cardBot <= m.vh, cs.name + ': the card bottom is on the screen (' + m.atTop.cardBot + ' of ' + m.vh + 'px)');
    // the question stays readable: at least two lines of it sit on the screen when the card opens
    assert.ok(m.atTop.msgTop >= 0, cs.name + ': the message starts on the screen (' + m.atTop.msgTop + 'px)');
    assert.ok(m.atTop.msgBot - Math.max(0, m.atTop.msgTop) >= 40, cs.name + ': at least two lines of the message are visible (' + m.atTop.msgH + 'px)');
    // and the buttons are reachable: they scroll into view inside the card
    assert.ok(m.atBot.btnsInside, cs.name + ': both buttons can be brought on screen (' + m.atBot.btns.map(b => b.t + '@' + (b.inside ? 'in' : 'out')).join(',') + ')');
    if (cs.h >= 320) {
      assert.equal(m.atTop.scrollable, 0, cs.name + ': a card that fits does not scroll at all (' + m.atTop.scrollable + 'px)');
      assert.ok(m.atTop.btnsInside, cs.name + ': with room to spare the buttons show without scrolling');
    }
    await close();
  }
  console.log('PASS the ask card stays on the screen and keeps its buttons reachable\n  ' + rows.join('\n  '));
});
