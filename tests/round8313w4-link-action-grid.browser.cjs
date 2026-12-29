// Round 8313 (worker 4): the link card's action buttons clipped their own labels at 200% text zoom.
//
// #plBtn ("Add playlist to queue"), #ytSearchBtn ("Search on YouTube") and #queueNextBtn ("+ Play next"; it read "+ Queue as next" until round 9493 renamed it) sit in
// two-column grids. Those grids are `1fr 1fr`, which is fluid in the viewport but not in the card: on a 320px phone
// the card is 268px and each button gets 130px, but at 200% text zoom (160px viewport) the card is 108px and each
// button gets 50px with 16px of padding, so 18px of text box. The label - the only thing telling a person what the
// button does - was cut: ytSearchBtn needed 71px in 48px.
//
// Row 1 is the defect: at 160px every one of the three must render its whole label, and must be given a column wide
// enough to hold one.
// Row 2 is the other half: at 320px they must still sit two-up, so the fix is a column minimum and not "stack always".
const assert = require('node:assert');
const fx = require('./vp-fixtures.cjs');

const IDS = ['#plBtn', '#ytSearchBtn', '#queueNextBtn'];

// Round 8520: the page URL was hardcoded to the harness's preferred port. When another lane's test
// holds 8538 the harness serves on a kernel-chosen port instead, and this navigated to the other
// lane's server - net::ERR_FAILED, which reads as a broken page rather than a busy port. It uses the
// origin the harness hands it.
require('./round538-harness.cjs')(async ({ p, origin }) => {
  await p.setViewportSize({ width: 160, height: 800 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.goto(origin + '/?cb=r8313', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(800);

  const read = () => p.evaluate((ids) => ids.map((sel) => {
    const el = document.querySelector(sel);
    if (!el) return { sel, missing: true };
    const r = el.getBoundingClientRect();
    return {
      sel, text: (el.textContent || '').trim().slice(0, 28),
      cw: el.clientWidth, sw: el.scrollWidth, w: Math.round(r.width), top: Math.round(r.top),
    };
  }), IDS);

  const narrow = await read();
  for (const e of narrow) {
    assert.ok(!e.missing, e.sel + ' is not in the page');
    assert.ok(e.cw >= 92, 'action button got a ' + e.cw + 'px text box at a 160px viewport: ' + e.sel + ' "' + e.text + '"');
    assert.ok(e.sw <= e.cw + 2, 'action button clipped its label at a 160px viewport: ' + e.sel + ' "' + e.text + '" needs ' + e.sw + 'px in ' + e.cw + 'px');
  }

  // Row 2: two-up at 320px.
  await p.setViewportSize({ width: 320, height: 800 });
  await p.waitForTimeout(500);
  const wide = await read();
  const byId = Object.fromEntries(wide.map((e) => [e.sel, e]));
  assert.ok(byId['#plBtn'] && byId['#ytSearchBtn'], 'pl-row buttons missing at 320px');
  assert.ok(Math.abs(byId['#plBtn'].top - byId['#ytSearchBtn'].top) <= 2, 'pl-row no longer lays out two-up at 320px: plBtn top ' + byId['#plBtn'].top + ' vs ytSearchBtn top ' + byId['#ytSearchBtn'].top);
  for (const e of wide) {
    assert.ok(e.sw <= e.cw + 2, 'action button clipped its label at 320px: ' + e.sel + ' "' + e.text + '" needs ' + e.sw + 'px in ' + e.cw + 'px');
  }

  console.log('PASS round8313: three action buttons show their whole label at a 160px viewport (' + narrow.map((e) => e.sel + ' ' + e.cw + 'px').join(', ') + '), still two-up at 320px');
  process.exit(0);
}).catch((e) => { console.error(e); process.exit(1); });
