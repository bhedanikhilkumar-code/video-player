// Round 8718: the watch reminder's due card is anchored 18px up from the bottom edge and, at 200% zoom, is 317px
// tall on a 284px screen - so it sat at top -51 and the line naming the video, which is the whole point of the
// card, was above the top edge while its three buttons stayed visible. Measured: 111x317 at -51..266.
// Below 200px it hangs from the top edge with a ceiling and scrolls inside itself, so the line naming the video
// and all three choices are on screen.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c,errors}) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  // A reminder that came due a moment ago: the card is raised by the app's own check on load.
  const raise = async (w, h) => {
    await p.setViewportSize({ width: w, height: h });
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.evaluate(() => {
      localStorage.setItem('vp-remind517.v1', JSON.stringify([{ id: 'round8718x', title: 'A saved video from my library', at: Date.now() - 2000 }]));
    });
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325);
    for (let i = 0; i < 16; i++) {
      if (await p.evaluate(() => { const e = document.getElementById('remDue517'); return !!e && !e.hidden; })) break;
      await p.waitForTimeout(500);
    }
    await p.waitForTimeout(500);
  };
  const settle = async () => {
    const snap = () => p.evaluate(() => { const e = document.getElementById('remDue517'); if (!e) return '';
      const b = e.getBoundingClientRect(); return [Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height)].join(','); });
    let last = null, same = 0;
    for (let i = 0; i < 30 && same < 4; i++) { const s = await snap(); if (s === last) same++; else { same = 0; last = s; } await p.waitForTimeout(90); }
    return same >= 4;
  };
  const read = () => p.evaluate(() => {
    const card = document.getElementById('remDue517');
    if (!card || card.hidden) return { missing: true };
    const b = card.getBoundingClientRect();
    const cs = getComputedStyle(card);
    const inside = (r) => r.top >= -0.5 && r.bottom <= innerHeight + 0.5 && r.left >= -0.5 && r.right <= innerWidth + 0.5;
    const tx = document.getElementById('remDueTx517');
    const tr = tx.getBoundingClientRect();
    const chips = [].slice.call(card.querySelectorAll('button')).map(x => {
      x.scrollIntoView({ block: 'nearest' });
      const r = x.getBoundingClientRect();
      const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
      return { text: (x.textContent || '').trim(), w: Math.round(r.width), h: Math.round(r.height),
        t: Math.round(r.top), b: Math.round(r.bottom),
        inCard: r.top >= b.top - 0.5 && r.bottom <= b.bottom + 0.5 && r.left >= b.left - 0.5 && r.right <= b.right + 0.5,
        inView: inside(r), reachable: hit ? (hit === x || x.contains(hit)) : false,
        hit: hit ? (hit.id || hit.tagName).toString().slice(0, 16) : null };
    });
    card.scrollTop = 0;
    return { vw: innerWidth, vh: innerHeight, css: { top: cs.top, bottom: cs.bottom, maxHeight: cs.maxHeight, overflowY: cs.overflowY },
      rect: { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) },
      inView: inside(b), sh: card.scrollHeight, ch: card.clientHeight,
      text: { value: (tx.textContent || '').trim(), t: Math.round(tr.top), b: Math.round(tr.bottom), inView: inside(tr) }, chips };
  });
  const rows = [];

  // ---- 200% zoom: the card hangs from the top edge, the line naming the video is on screen ----
  await raise(160, 284);
  const stable = await settle();
  const m = await read();
  assert.ok(!m.missing, 'the reminder card appeared');
  assert.ok(stable, 'the card held still for four readings before it was measured');
  assert.equal(m.vw, 160, 'the viewport is 160 CSS px wide (' + m.vw + ')');
  assert.ok(m.inView, 'the whole card is on screen (' + JSON.stringify(m.rect) + ')');
  assert.ok(m.rect.t >= 4 && m.rect.t <= 20, 'it hangs from the top edge (' + m.rect.t + ', css top ' + m.css.top + ')');
  assert.notEqual(m.css.maxHeight, 'none', 'and it carries a ceiling (' + m.css.maxHeight + ')');
  assert.equal(m.css.overflowY, 'auto', 'and scrolls inside itself (' + m.css.overflowY + ')');
  assert.match(m.text.value, /Time to watch/, 'the line naming the video is there (' + m.text.value + ')');
  assert.ok(m.text.inView, 'and on screen (' + JSON.stringify(m.text) + ')');
  assert.equal(m.chips.length, 3, 'all three choices are there (' + m.chips.length + ')');
  for (const chip of m.chips) {
    assert.ok(chip.h >= 44, chip.text + ': clears 44px (' + chip.h + ')');
    assert.ok(chip.inCard, chip.text + ': sits inside the card (' + JSON.stringify(chip) + ')');
    assert.ok(chip.inView, chip.text + ': and inside the viewport');
    assert.ok(chip.reachable, chip.text + ': is the thing under its own centre (' + chip.hit + ')');
  }
  rows.push('160x284: card ' + m.rect.w + 'x' + m.rect.h + ' at ' + m.rect.t + '..' + m.rect.b + ' (content ' + m.sh + ' in ' + m.ch + ', scrolls), line at ' + m.text.t + '..' + m.text.b + ', three chips ' + m.chips.map(x => x.h).join('/') + ' tall and reachable');

  // ---- the wider size keeps the bottom anchor ----
  await raise(320, 568);
  const s2 = await settle();
  const x = await read();
  assert.ok(!x.missing, '320x568: the reminder card appeared');
  assert.ok(s2, '320x568: the card held still for four readings');
  assert.ok(x.inView, '320x568: the card is on screen (' + JSON.stringify(x.rect) + ')');
  assert.ok(x.text.inView, '320x568: the line naming the video is on screen');
  assert.ok(x.rect.b <= x.vh - 8, '320x568: still anchored above the bottom edge (bottom ' + x.rect.b + ' of ' + x.vh + ')');
  for (const chip of x.chips) assert.ok(chip.reachable, '320x568: "' + chip.text + '" is tappable (' + chip.hit + ')');
  rows.push('320x568: card ' + x.rect.w + 'x' + x.rect.h + ' at ' + x.rect.t + '..' + x.rect.b + ', line on screen, three chips tappable');
  assert.deepEqual((errors || []).filter(e => /error/i.test(String(e))), [], 'no page errors');
  console.log('PASS the reminder card fits the screen at 200% zoom\n  ' + rows.join('\n  '));
});
