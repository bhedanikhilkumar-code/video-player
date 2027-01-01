// Round 8720: the five fixed cards were pinned to the top edge below 200px of WIDTH only, so a phone held
// sideways at 200% zoom - 320x160 - got none of it. Measured on merged main at 320x160: the break card sat at
// -92..80 (172px tall on a 160px screen), the add-to-Home-Screen card at -63..148 (211px tall) and the watch
// reminder's due card at -328..-69, wholly above the screen with nothing visible at all.
// The same rules now also match a short viewport, so the height axis is covered as well as the width one.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c,origin,errors}) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  // The page never goes quiet (6,860 mutations in 60s), so a position is taken once four readings in a row
  // agree - here inside the page, on the card, right after it appears.
  const measure = (id) => p.evaluate(async (id) => {
    const card = document.getElementById(id);
    if (!card) return { missing: true };
    const rect = () => { const b = card.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)].join(','); };
    let last = null, same = 0;
    for (let i = 0; i < 60 && same < 4; i++) { const s = rect(); if (s === last) same++; else { same = 0; last = s; } await new Promise(r => requestAnimationFrame(r)); }
    const b = card.getBoundingClientRect();
    const cs = getComputedStyle(card);
    const inside = (r) => r.top >= -0.5 && r.bottom <= innerHeight + 0.5 && r.left >= -0.5 && r.right <= innerWidth + 0.5;
    const chips = [].slice.call(card.querySelectorAll('button')).map(x => {
      card.scrollTop = Math.max(0, x.offsetTop - 8);
      const r = x.getBoundingClientRect();
      const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
      return { text: (x.textContent || '').trim().slice(0, 20), h: Math.round(r.height),
        inCard: r.top >= b.top - 0.5 && r.bottom <= b.bottom + 0.5, inView: inside(r),
        reachable: hit ? (hit === x || x.contains(hit)) : false, hit: hit ? (hit.id || hit.tagName).toString().slice(0, 16) : null };
    });
    card.scrollTop = 0;
    return { settled: same >= 4, vw: innerWidth, vh: innerHeight,
      css: { top: cs.top, bottom: cs.bottom, maxHeight: cs.maxHeight, overflowY: cs.overflowY },
      rect: { t: Math.round(b.top), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) },
      inView: inside(b), sh: card.scrollHeight, ch: card.clientHeight, chips };
  }, id);
  const showBreak = async () => {
    await p.evaluate(() => { if (typeof window.__vpRestCardDemo === 'function') window.__vpRestCardDemo(); });
    await p.waitForFunction(() => !!document.getElementById('vpBreak'), null, { timeout: 8000 });
  };
  const rows = [];

  // ---- 320x160: a phone held sideways at 200% zoom ----
  await p.setViewportSize({ width: 320, height: 160 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await showBreak();
  const b1 = await measure('vpBreak');
  assert.ok(!b1.missing, 'the break card appeared');
  assert.ok(b1.settled, 'the break card held still for four readings');
  assert.equal(b1.vh, 160, 'the viewport is 160 CSS px tall (' + b1.vh + ')');
  assert.ok(b1.inView, 'break card: wholly on screen (' + JSON.stringify(b1.rect) + ')');
  assert.ok(b1.rect.t >= 4 && b1.rect.t <= 20, 'break card: hangs from the top edge (' + b1.rect.t + ', css top ' + b1.css.top + ')');
  assert.equal(b1.css.overflowY, 'auto', 'break card: scrolls inside itself (' + b1.css.overflowY + ')');
  for (const chip of b1.chips) assert.ok(chip.reachable && chip.h >= 44, 'break card: "' + chip.text + '" reachable at 44+ (' + chip.h + ', ' + chip.hit + ')');
  rows.push('320x160 break card ' + b1.rect.w + 'x' + b1.rect.h + ' at ' + b1.rect.t + '..' + b1.rect.b + ' (content ' + b1.sh + ' in ' + b1.ch + ')');

  await p.goto(origin + '/?a2hs=1', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 30000 });
  await p.waitForTimeout(800);
  const b2 = await measure('a2hs');
  assert.ok(!b2.missing && b2.settled, 'the add-to-Home-Screen card appeared and held still');
  assert.ok(b2.inView, 'add-to-Home-Screen card: wholly on screen (' + JSON.stringify(b2.rect) + ')');
  assert.ok(b2.rect.t >= 4 && b2.rect.t <= 20, 'add-to-Home-Screen card: hangs from the top edge (' + b2.rect.t + ')');
  for (const chip of b2.chips) assert.ok(chip.reachable, 'add-to-Home-Screen card: "' + chip.text + '" reachable (' + chip.hit + ')');
  rows.push('320x160 add-to-Home-Screen card ' + b2.rect.w + 'x' + b2.rect.h + ' at ' + b2.rect.t + '..' + b2.rect.b);

  await p.evaluate(() => { localStorage.setItem('vp-remind517.v1', JSON.stringify([{ id: 'round8720x', title: 'A saved video from my library', at: Date.now() - 2000 }])); });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForFunction(() => { const e = document.getElementById('remDue517'); return !!e && !e.hidden; }, null, { timeout: 15000 });
  // the card animates in; wait until it has a real height before measuring it, or a mid-layout 26px box gets
  // measured and passes a check that only looks at its top
  await p.waitForFunction(() => { const e = document.getElementById('remDue517'); return e && e.getBoundingClientRect().height > 100; }, null, { timeout: 8000 });
  await p.waitForTimeout(300);
  const b3 = await measure('remDue517');
  assert.ok(!b3.missing && b3.settled, 'the reminder card appeared and held still');
  assert.ok(b3.inView, 'reminder card: wholly on screen (' + JSON.stringify(b3.rect) + ')');
  assert.ok(b3.rect.h >= 100, 'reminder card: has a real height, not a collapsed box (' + b3.rect.h + ')');
  assert.ok(b3.rect.h <= b3.vh, 'reminder card: within the viewport height (' + b3.rect.h + ' of ' + b3.vh + ')');
  assert.ok(b3.rect.t >= 4 && b3.rect.t <= 20, 'reminder card: hangs from the top edge (' + b3.rect.t + ')');
  for (const chip of b3.chips) assert.ok(chip.h >= 44, 'reminder card: "' + chip.text + '" clears 44px (' + chip.h + ')');
  // the strongest proof that the choices are reachable at this size: press one
  await p.locator('#remDueNo517').click({ timeout: 5000 });
  await p.waitForTimeout(500);
  const gone = await p.evaluate(() => { const e = document.getElementById('remDue517'); return !e || e.hidden; });
  assert.ok(gone, 'reminder card: "Not now" can be pressed at this size, and it dismisses the card');
  rows.push('320x160 reminder card ' + b3.rect.w + 'x' + b3.rect.h + ' at ' + b3.rect.t + '..' + b3.rect.b + ' (content ' + b3.sh + ' in ' + b3.ch + '), "Not now" pressed');

  // ---- the tall narrow case still behaves, and a normal phone is untouched ----
  await p.setViewportSize({ width: 160, height: 284 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await showBreak();
  const n1 = await measure('vpBreak');
  assert.ok(n1.inView && n1.rect.t >= 4 && n1.rect.t <= 20, '160x284 break card still hangs from the top edge (' + JSON.stringify(n1.rect) + ')');
  rows.push('160x284 break card ' + n1.rect.w + 'x' + n1.rect.h + ' at ' + n1.rect.t + '..' + n1.rect.b + ' (unchanged)');

  await p.setViewportSize({ width: 320, height: 568 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await showBreak();
  const w1 = await measure('vpBreak');
  assert.ok(w1.inView, '320x568 break card on screen (' + JSON.stringify(w1.rect) + ')');
  assert.ok(w1.rect.b <= w1.vh - 40, '320x568 break card still anchored above the bottom edge (bottom ' + w1.rect.b + ' of ' + w1.vh + ')');
  rows.push('320x568 break card ' + w1.rect.w + 'x' + w1.rect.h + ' at ' + w1.rect.t + '..' + w1.rect.b + ' (unchanged)');
  assert.deepEqual((errors || []).filter(e => /error/i.test(String(e))), [], 'no page errors');
  console.log('PASS the fixed cards fit a short viewport too\n  ' + rows.join('\n  '));
});
