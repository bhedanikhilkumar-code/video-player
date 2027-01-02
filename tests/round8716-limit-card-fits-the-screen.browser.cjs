// Round 8716: the daily-limit card is the break card's sibling - same fixed bottom:80px anchor, same
// min(430px, 100vw - 32px) width - and it carries a heading, a sentence and three chips, so at 200% zoom it is
// 350px tall on a 284px screen. Measured at 160x284: card 128x350 at top -145, the heading "Daily limit reached"
// at -126..-84, entirely above the top edge, leaving three bare buttons ("+15 min more", "Keep watching today",
// "Pause here") with nothing on screen saying what they are for.
// Below 200px it now hangs from the top edge with a ceiling and scrolls inside itself, so the heading is the
// first thing on screen and every choice can be reached.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c,errors}) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  function wav(sec, rate = 8000) { const n = sec * rate, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(3000 * Math.sin(i / 8)), 44 + i * 2); return b; }
  // The card only appears from a 10-second interval check, and only when today's watched seconds pass the limit.
  // prefs.dailyLimit is restored only for 0/30/60/120/240, so the seed uses 30 minutes against 31 watched.
  const seedAndPlay = async (w, h) => {
    await p.setViewportSize({ width: w, height: h });
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.evaluate(() => {
      const d = new Date();
      const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1860, plays: 1, videos: {}, days: { [k]: 1860 }, hours: {} }));
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); pr.dailyLimit = 30;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    });
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.locator('#lpFile').setInputFiles({ name: 't.wav', mimeType: 'audio/wav', buffer: wav(40) });
    await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 1 && lpVideo.duration > 20, null, { timeout: 15000 });
    await p.evaluate(() => { lpVideo.muted = true; lpVideo.play().catch(() => {}); });
    for (let i = 0; i < 16; i++) {
      if (await p.evaluate(() => !!document.getElementById('vpLimit'))) break;
      await p.waitForTimeout(1000);
    }
    await p.waitForTimeout(700);
  };
  const settle = async () => {
    const snap = () => p.evaluate(() => { const e = document.getElementById('vpLimit'); if (!e) return '';
      const b = e.getBoundingClientRect(); return [Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height)].join(','); });
    let last = null, same = 0;
    for (let i = 0; i < 30 && same < 4; i++) { const s = await snap(); if (s === last) same++; else { same = 0; last = s; } await p.waitForTimeout(90); }
    return same >= 4;
  };
  const read = () => p.evaluate(() => {
    const card = document.getElementById('vpLimit');
    if (!card) return { missing: true };
    const b = card.getBoundingClientRect();
    const cs = getComputedStyle(card);
    const inside = (r) => r.top >= -0.5 && r.bottom <= innerHeight + 0.5 && r.left >= -0.5 && r.right <= innerWidth + 0.5;
    const head = card.querySelector('h3'), para = card.querySelector('p');
    const chips = [].slice.call(card.querySelectorAll('button')).map(x => {
      x.scrollIntoView({ block: 'nearest' });
      const r = x.getBoundingClientRect();
      const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
      return { text: (x.textContent || '').trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height),
        t: Math.round(r.top), b: Math.round(r.bottom),
        inCard: r.top >= b.top - 0.5 && r.bottom <= b.bottom + 0.5 && r.left >= b.left - 0.5 && r.right <= b.right + 0.5,
        inView: inside(r), reachable: hit ? (hit === x || x.contains(hit)) : false,
        hit: hit ? (hit.id || hit.className || hit.tagName).toString().slice(0, 20) : null };
    });
    card.scrollTop = 0;
    const hr = head ? head.getBoundingClientRect() : null, pr = para ? para.getBoundingClientRect() : null;
    return { vw: innerWidth, vh: innerHeight, css: { top: cs.top, bottom: cs.bottom, maxHeight: cs.maxHeight, overflowY: cs.overflowY },
      rect: { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) },
      inView: inside(b), sh: card.scrollHeight, ch: card.clientHeight,
      head: hr ? { text: (head.textContent || '').trim(), t: Math.round(hr.top), b: Math.round(hr.bottom), inView: inside(hr) } : null,
      para: pr ? { t: Math.round(pr.top), b: Math.round(pr.bottom), inView: inside(pr) } : null,
      chips };
  });
  const rows = [];

  // ---- 200% zoom: the card hangs from the top edge, its heading is what you see first ----
  await seedAndPlay(160, 284);
  const stable = await settle();
  const m = await read();
  assert.ok(!m.missing, 'the daily-limit card appeared');
  assert.ok(stable, 'the card held still for four readings before it was measured');
  assert.equal(m.vw, 160, 'the viewport is 160 CSS px wide (' + m.vw + ')');
  assert.ok(m.inView, 'the whole card is on screen (' + JSON.stringify(m.rect) + ')');
  assert.ok(m.rect.t >= 4 && m.rect.t <= 20, 'it hangs from the top edge (' + m.rect.t + ', css top ' + m.css.top + ')');
  assert.notEqual(m.css.maxHeight, 'none', 'and it carries a ceiling (' + m.css.maxHeight + ')');
  assert.equal(m.css.overflowY, 'auto', 'and scrolls inside itself rather than outgrowing the screen (' + m.css.overflowY + ')');
  assert.ok(m.head && m.head.inView, 'the heading is on screen (' + JSON.stringify(m.head) + ')');
  assert.equal(m.head.text, 'Daily limit reached', 'and says what the card is (' + m.head.text + ')');
  assert.ok(m.para && m.para.inView, 'the sentence is on screen too');
  assert.equal(m.chips.length, 3, 'all three choices are there (' + m.chips.length + ')');
  for (const chip of m.chips) {
    assert.ok(chip.inCard, chip.text + ': sits inside the card (' + JSON.stringify(chip) + ')');
    assert.ok(chip.inView, chip.text + ': and inside the viewport (' + JSON.stringify(chip) + ')');
    assert.ok(chip.h >= 44, chip.text + ': clears 44px (' + chip.h + ')');
    assert.ok(chip.reachable, chip.text + ': is the thing under its own centre (' + chip.hit + ')');
  }
  rows.push('160x284: card ' + m.rect.w + 'x' + m.rect.h + ' at ' + m.rect.t + '..' + m.rect.b + ' (content ' + m.sh + ' in ' + m.ch + ', scrolls), heading "' + m.head.text + '" at ' + m.head.t + '..' + m.head.b + ', three chips reachable');

  // ---- the wider sizes keep the bottom anchor ----
  for (const [w, h] of [[320, 568], [390, 844]]) {
    await seedAndPlay(w, h);
    const s = await settle();
    const x = await read();
    assert.ok(!x.missing, w + 'x' + h + ': the card appeared');
    assert.ok(s, w + 'x' + h + ': the card held still for four readings');
    assert.ok(x.inView, w + 'x' + h + ': the card is on screen (' + JSON.stringify(x.rect) + ')');
    assert.ok(x.head && x.head.inView, w + 'x' + h + ': the heading is on screen');
    assert.ok(x.rect.b <= x.vh - 40, w + 'x' + h + ': still anchored above the bottom edge (bottom ' + x.rect.b + ' of ' + x.vh + ')');
    for (const chip of x.chips) assert.ok(chip.reachable, w + 'x' + h + ': "' + chip.text + '" is tappable (' + chip.hit + ')');
    rows.push(w + 'x' + h + ': card ' + x.rect.w + 'x' + x.rect.h + ' at ' + x.rect.t + '..' + x.rect.b + ', heading on screen, three chips tappable');
  }
  assert.deepEqual((errors || []).filter(e => /error/i.test(String(e))), [], 'no page errors');
  console.log('PASS the daily-limit card fits the screen at 200% zoom\n  ' + rows.join('\n  '));
});
