// GUARD-BUDGET: 90 s - measured 19.7 s (fine) and 19.9 s (coarse) as two separate probe runs at 390x844 on 2026-12-23,
// so the pair is about 40 s plus boot; 90 s leaves room for a loaded box without inviting a trim.
// Round 13572 (worker 8): the gesture pad and the car overlay keep their text inside their own boxes at 200% on a phone.
// Measured first, then pinned: at 390x844 with text at 200% and a video loaded, #gesturePad is 290x313 with four controls
// (itself, #gpLeft, .gp-vol, #gpRight) and none of them spills; the car overlay opens seven controls and none spills, its
// worst forced spill being 63.6 px on the "-10" button. Nothing on main enforced either, so a future round could break
// them silently - the text is what a person reads at 200%, and a spill lands in the neighbouring control.
//
// Two traps this guard closes on purpose, both measured today: a zero taken while the pad card is hidden reads 0x0 and
// flags nothing, so the pad box is asserted non-zero before any spill is believed; and a forced 18px cap is applied to
// the same controls afterwards, because a run whose forced-bad state flags nothing has a blind instrument, not a clean
// surface. The harness runs the whole body twice at a phone width - fine pointer, then coarse (hover:none, pointer:coarse)
// - and hands this test the mode, so both are covered by one guard.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, errors, pointer }) => {
  const mode = pointer || 'fine';
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  await c.route('**youtube-nocookie.com/embed/**', (route) => route.fulfill({ status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");if(++n>3)clearInterval(t)},300)</script>' }));

  // every helper this needs lives inside the function: p.evaluate sends the body alone, so a helper from this file's
  // scope is undefined in the page and the guard would fail on its own plumbing rather than on the app
  const READ = (kind) => {
    const glyphsOf = (el) => {
      const glyphs = [];
      const walk = (node) => {
        for (const n of node.childNodes) {
          if (n.nodeType === 3) {
            for (let j = 0; j < n.nodeValue.length; j++) {
              if (!n.nodeValue[j].trim()) continue;
              const rg = document.createRange(); rg.setStart(n, j); rg.setEnd(n, j + 1);
              const g = rg.getBoundingClientRect();
              if (g.width || g.height) glyphs.push({ l: g.left, r: g.right, t: g.top, b: g.bottom });
            }
          } else if (n.nodeType === 1 && n.tagName !== 'SCRIPT') walk(n);
        }
      };
      walk(el);
      return glyphs;
    };
    const spillOf = (el, b) => {
      let worst = 0, side = '';
      for (const g of glyphsOf(el)) {
        for (const [nm, v] of [['left', b.left - g.l], ['right', g.r - b.right], ['top', b.top - g.t], ['bottom', g.b - b.bottom]]) {
          if (v > worst) { worst = v; side = nm; }
        }
      }
      return { worst, side };
    };
    const one = (el, tag) => {
      const b = el.getBoundingClientRect();
      const sp = spillOf(el, b);
      return { tag, key: el.id || String(el.className || '').split(' ')[0], id: el.id || String(el.className || '').split(' ')[0],
        text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 28),
        box: { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height },
        w: Math.round(b.width), h: Math.round(b.height), spill: Math.round(sp.worst * 10) / 10, side: sp.side };
    };
    if (kind === 'pad') {
      const pad = document.getElementById('gesturePad');
      if (!pad) return null;
      const list = [one(pad, 'pad')];
      for (const el of pad.children) list.push(one(el, 'child'));
      return list;
    }
    const SEL = 'button, [role="button"], input:not([type="hidden"]), select, summary, a[href], .chip';
    const out = [];
    let i = 0;
    for (const el of document.querySelectorAll(SEL)) {
      i++;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
      const b = el.getBoundingClientRect();
      if (b.width < 1 || b.height < 1) continue;
      if (el.closest('[hidden]')) continue;
      const item = one(el, 'ctl');
      item.key = (el.id || String(el.className || '').split(' ')[0] || el.tagName) + '#' + i;
      out.push(item);
    }
    return out;
  };

  const flagged = (list) => list.filter((x) => x.spill > 0.5);

  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(500);
  // the Player section's controls only exist once a video is loaded: without this the pad card is 0x0 and every number
  // below is a zero from a hidden card, which is the blind-instrument shape this guard exists to refuse
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 12000 });
  await p.waitForTimeout(600);
  await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 32 } });
  await p.waitForTimeout(400);
  // a settled surface: four identical pad readings before anything counts (the card animates in)
  let sig = '', same = 0;
  for (let i = 0; i < 14 && same < 3; i++) {
    await p.waitForTimeout(250);
    const now = await p.evaluate(() => { const pad = document.getElementById('gesturePad'); if (!pad) return 'none'; const b = pad.getBoundingClientRect(); return Math.round(b.width) + 'x' + Math.round(b.height); });
    if (now === sig) same++; else { same = 0; sig = now; }
  }
  await p.evaluate(() => { const pad = document.getElementById('gesturePad'); if (pad) pad.scrollIntoView({ block: 'center' }); });
  await p.waitForTimeout(400);

  const pad = await p.evaluate(READ, 'pad');
  assert.ok(pad, 'the gesture pad is on the page');
  assert.ok(pad[0].w > 1 && pad[0].h > 1, 'the pad card is showing before anything is measured (' + pad[0].w + 'x' + pad[0].h + ') - a 0x0 card reads as a clean zero and is not one');
  const padFlag = flagged(pad);
  assert.deepEqual(padFlag.map((f) => f.id + ' ' + f.spill + 'px ' + f.side), [],
    mode + ': no text leaves the gesture pad or its three parts at 200% (pad ' + pad[0].w + 'x' + pad[0].h + ', ' + (pad.length - 1) + ' parts)');

  const before = await p.evaluate(READ, 'controls');
  const pt = await p.evaluate(() => { const e = document.getElementById('carBtn287'); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; });
  assert.ok(pt, 'the car mode button is on the page');
  await p.waitForTimeout(250);
  await p.mouse.move(pt.x, pt.y); await p.mouse.down(); await p.mouse.up();
  await p.waitForTimeout(1000);
  const after = await p.evaluate(READ, 'controls');
  const beforeKeys = new Set(before.map((x) => x.key));
  const fresh = after.filter((x) => !beforeKeys.has(x.key));
  assert.ok(fresh.length >= 5, mode + ': the car overlay opens its controls (' + fresh.length + ' new, 7 measured on 2026-12-23)');
  const carFlag = flagged(fresh);
  assert.deepEqual(carFlag.map((f) => f.id + ' ' + f.spill + 'px ' + f.side + ' "' + f.text + '"'), [],
    mode + ': no text leaves any of the ' + fresh.length + ' car overlay controls at 200%');

  // the instrument proof: force a known-bad box on the same controls. Zero flagged here means the measurement is blind,
  // not that the surface is clean, and that is a failure of this guard rather than a pass.
  await p.evaluate(() => {
    const st = document.createElement('style'); st.id = 'vp-force-bad';
    st.textContent = 'button,[role="button"],.chip,#gesturePad,#gesturePad *{max-width:18px !important;min-width:0 !important;overflow:visible !important;white-space:nowrap !important}';
    document.head.appendChild(st);
  });
  await p.waitForTimeout(400);
  const forcedPad = flagged(await p.evaluate(READ, 'pad'));
  const after2 = await p.evaluate(READ, 'controls');
  const freshKeys = new Set(fresh.map((x) => x.key));
  const forcedCar = flagged(after2.filter((x) => freshKeys.has(x.key)));
  await p.evaluate(() => { const st = document.getElementById('vp-force-bad'); if (st) st.remove(); });
  assert.ok(forcedPad.length > 0, mode + ': the forced 18px cap flags the pad, so the zero above is a measurement and not a blind instrument');
  assert.ok(forcedCar.length > 0, mode + ': the forced 18px cap flags the car overlay, so the zero above is a measurement and not a blind instrument');

  console.log('PASS ' + mode + ': pad ' + pad[0].w + 'x' + pad[0].h + ' with ' + (pad.length - 1) + ' parts clean at 200%, car overlay ' + fresh.length +
    ' controls clean, forced cap flagged ' + forcedPad.length + ' pad and ' + forcedCar.length + ' car controls (worst ' +
    Math.max(...forcedCar.map((f) => f.spill)) + 'px)');
});
