// Round 8717: the wind-down reminder is a fixed card anchored 80px up from the bottom edge, and at 200% zoom it
// is 283px tall on a 284px screen - so it sat at top -79 with the sentence it exists to say above the screen and
// only its two chips left visible. Measured: card 128x283 at -79..204.
// Below 200px it hangs from the top edge with a ceiling, so the sentence and both choices are on screen.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c,errors}) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const labels = () => p.evaluate(() => {
    const b = document.getElementById('windBanner');
    if (!b) return { missing: true };
    const t = (id) => { const e = document.getElementById(id); return e ? (e.textContent || '').trim() : null; };
    return { para: t('windBannerTx'), go: t('windGo'), no: t('windNo') };
  });
  const rows = [];

  // ---- the reminder's own words ----
  await p.setViewportSize({ width: 320, height: 568 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  const m = await labels();
  assert.ok(!m.missing, 'the wind-down reminder exists on the page');
  assert.ok(m.para && m.para.length > 0, 'it says something (' + JSON.stringify(m.para) + ')');
  assert.match(m.para, /sleep timer/i, 'and says what it is for (' + m.para + ')');
  assert.ok(m.go && m.go.length > 0, 'the first button is labelled (' + JSON.stringify(m.go) + ')');
  assert.match(m.go, /timer/i, 'and names what it starts (' + m.go + ')');
  assert.ok(m.no && m.no.length > 0, 'the second button is labelled (' + JSON.stringify(m.no) + ')');
  rows.push('320x568: "' + m.para + '" with "' + m.go + '" and "' + m.no + '"');

  // ---- the card at 200% zoom: on screen, both buttons 44px and tappable ----
  await p.setViewportSize({ width: 160, height: 284 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  const narrow = await labels();
  assert.equal(narrow.para, m.para, 'the same sentence at 200% zoom');
  await p.evaluate(() => { const b = document.getElementById('windBanner'); b.hidden = false; });
  await p.waitForTimeout(700);
  const card = await p.evaluate(() => {
    const b = document.getElementById('windBanner'); const r = b.getBoundingClientRect();
    const inside = (x) => x.top >= -0.5 && x.bottom <= innerHeight + 0.5 && x.left >= -0.5 && x.right <= innerWidth + 0.5;
    const one = (id) => { const e = document.getElementById(id); const q = e.getBoundingClientRect();
      const hit = document.elementFromPoint(Math.round(q.left + q.width / 2), Math.round(q.top + q.height / 2));
      return { text: (e.textContent || '').trim(), w: Math.round(q.width), h: Math.round(q.height), t: Math.round(q.top), b: Math.round(q.bottom),
        inCard: q.top >= r.top - 0.5 && q.bottom <= r.bottom + 0.5 && q.left >= r.left - 0.5 && q.right <= r.right + 0.5,
        inView: inside(q), reachable: hit ? (hit === e || e.contains(hit)) : false, hit: hit ? (hit.id || hit.tagName).toString().slice(0, 16) : null }; };
    return { vw: innerWidth, rect: { t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) },
      inView: inside(r), go: one('windGo'), no: one('windNo') };
  });
  assert.ok(card.inView, 'the card is wholly on screen (' + JSON.stringify(card.rect) + ')');
  for (const btn of [card.go, card.no]) {
    assert.ok(btn.text.length > 0, 'the button carries a label (' + JSON.stringify(btn.text) + ')');
    assert.ok(btn.h >= 44, btn.text + ': clears 44px (' + btn.h + ')');
    assert.ok(btn.inCard, btn.text + ': sits inside the card');
    assert.ok(btn.inView, btn.text + ': and inside the viewport');
    assert.ok(btn.reachable, btn.text + ': is the thing under its own centre (' + btn.hit + ')');
  }
  rows.push('160x284: card ' + card.rect.w + 'x' + card.rect.h + ' at ' + card.rect.t + '..' + card.rect.b + ', "' + card.go.text + '" ' + card.go.w + 'x' + card.go.h + ' and "' + card.no.text + '" ' + card.no.w + 'x' + card.no.h + ' both tappable');
  assert.deepEqual((errors || []).filter(e => /error/i.test(String(e))), [], 'no page errors');
  console.log('PASS the wind-down card fits the screen at 200% zoom\n  ' + rows.join('\n  '));
});
