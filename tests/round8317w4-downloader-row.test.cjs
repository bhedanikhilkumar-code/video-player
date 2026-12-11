// Round 8317 (worker 4): the downloader's action row, where my own 8316 fix pushed two controls out of the card.
//
// #dlInfoBtn was flex: 1 1 0% in a row that refuses to wrap, so it was squeezed to 18px and its overflow:hidden cut
// "Get formats" to "Get format". 8316 gave that one button its own width, which fixed its label and pushed its two
// neighbours out of the card: dlPasteBtn 52px past the card, dlQAllBtn 122px past, against 46px before. The row is
// what is wrong, not the button.
//
// Row 1: all three controls fit inside the row's card at a 160px viewport.
// Row 2: each one's painted label fits inside its own box.
const assert = require('node:assert');

const IDS = ['dlInfoBtn', 'dlPasteBtn', 'dlQAllBtn'];

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 160, height: 800 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.goto('http://localhost:8538/?cb=r8317', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(900);

  const read = () => p.evaluate((ids) => ids.map((id) => {
    const b = document.getElementById(id);
    if (!b || !b.getClientRects().length) return { id, missing: true };
    const bb = b.getBoundingClientRect();
    const card = document.getElementById('dl-body');
    const cs = getComputedStyle(card);
    const contentRight = card.getBoundingClientRect().right - parseFloat(cs.paddingRight);
    const rg = document.createRange(); rg.selectNodeContents(b);
    const lines = Array.from(rg.getClientRects()).filter((x) => x.width > 0);
    return { id, text: (b.textContent || '').trim().slice(0, 18), w: Math.round(bb.width),
      over: Math.round(bb.right - contentRight), paintOver: lines.reduce((m, x) => Math.max(m, Math.round(x.right - bb.right)), 0) };
  }), IDS);

  const narrow = await read();
  const seen = narrow.filter((e) => !e.missing);
  assert.ok(seen.length === 3, 'expected all three downloader actions on screen, saw ' + JSON.stringify(narrow));
  const table = [];
  for (const e of seen) {
    table.push(e.id + ' ' + e.w + 'px' + (e.over > 1 ? ' +' + e.over + ' outside' : ''));
    assert.ok(e.over <= 1, 'control sticks out of the downloader card: #' + e.id + ' "' + e.text + '" ' + e.over + 'px past the card content box (' + e.w + 'px wide)');
    assert.ok(e.paintOver <= 1, 'control clipped its own label: #' + e.id + ' "' + e.text + '" ' + e.paintOver + 'px past its own box');
  }

  await p.setViewportSize({ width: 320, height: 800 });
  await p.waitForTimeout(500);
  const wide = (await read()).filter((e) => !e.missing);
  for (const e of wide) {
    assert.ok(e.over <= 1 && e.paintOver <= 1, 'control does not fit at 320px: #' + e.id + ' ' + e.over + 'px outside, ' + e.paintOver + 'px label past');
  }

  console.log('PASS round8317: downloader actions fit their card and their labels at 160px and 320px | ' + table.join(' | '));
  process.exit(0);
}).catch((e) => { console.error(e); process.exit(1); });
