// Round 13844 (w19): a bin with twenty rows in it pushed its own way out 1,300px below the fold.
// Red on the tree before the fix: the panel was 1,630px tall, overflow visible, and Close sat at y=2172.
const R = '/home/sandbox/w19land/tests/';
const assert = require('assert');

function seed(n) {
  const rows = [];
  for (let i = 0; i < n; i++) rows.push({ list: 'favs', item: { id: 'Q' + String(i).padStart(10, '0'), title: 'A fairly long lecture recording title number ' + i }, at: Date.now() - i * 86400000 });
  return rows;
}

require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: Number(process.env.W || 320), height: 844 });
  await boot();
  await p.evaluate((rows) => { localStorage.setItem('vp-bin.v1', JSON.stringify(rows)); }, seed(20));
  await boot();
  await p.waitForTimeout(1600);
  await p.evaluate(() => { const b = document.getElementById('binBtn'); if (b) { b.scrollIntoView({ block: 'center' }); b.click(); } });
  await p.waitForTimeout(900);

  const out = await p.evaluate(() => {
    const r = (e) => { const b = e.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) }; };
    const panel = document.getElementById('binPanel');
    const list = document.getElementById('binList');
    const close = document.getElementById('binClose');
    return {
      vh: innerHeight,
      panel: r(panel),
      panelOverflow: getComputedStyle(panel).overflowY,
      listOverflow: list ? getComputedStyle(list).overflowY : null,
      listScrolls: list ? list.scrollHeight > list.clientHeight : null,
      rows: panel ? panel.querySelectorAll('#binList .row').length : 0,
      close: r(close),
      closeInView: r(close).bottom <= innerHeight && r(close).top >= 0,
      chipH: r(close).h
    };
  });

  assert.strictEqual(out.rows, 20, 'every row is still listed: ' + out.rows);
  assert.ok(out.chipH >= 44, 'the way out is still a 44px target: ' + out.chipH + 'px');
  assert.ok(out.closeInView, 'Close is on the screen when the panel opens, not ' + out.close.top + 'px down a ' + out.vh + 'px screen: ' + JSON.stringify(out.close));
  assert.ok(out.panel.h <= Math.round(out.vh * 0.75), 'the panel keeps three quarters of the screen or less: ' + out.panel.h + 'px of ' + out.vh);
  assert.ok(out.listScrolls, 'the list scrolls inside itself rather than growing the page: scrollHeight vs clientHeight');
  console.log('PASS the bin panel keeps its way out on screen with twenty rows in it (' + JSON.stringify(out) + ')');
});
