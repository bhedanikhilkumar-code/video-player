// Round 8316 (worker 4): controls wider than the card they live in, at 200% text zoom.
//
// The compare, frames, timing and paired-capture cards are 82px wide with 12px padding, so their content box is 58px,
// while their buttons measured 70-98px: a button cannot shrink below its longest word plus its padding, and the flex
// row it sits in does not shrink it, so its right edge landed 3-40px outside the card. The label inside the button
// was never clipped - the card cut the button - which is why the earlier sweep, built from leaf elements whose own
// text overflowed, could not see any of this.
//
// Row 1: every control's box fits inside its card's content box.
// Row 2: every control's painted label still fits inside its own box (a fix that shrinks the box without letting the
// word break would trade one cut for another).
const assert = require('node:assert');

const CARDS = ['soundCompare448', 'frameMatch446', 'frameDiff446', 'timingCalibration446', 'pairedCapture446'];

require('./round538-harness.cjs')(async ({ p, origin }) => {
  await p.setViewportSize({ width: 160, height: 800 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.goto(origin + '?cb=r8316', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(800);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(500);

  const r = await p.evaluate((cards) => {
    const out = [];
    for (const cid of cards) {
      const card = document.getElementById(cid);
      if (!card) { out.push({ cid, missing: true }); continue; }
      const cb = card.getBoundingClientRect(), cs = getComputedStyle(card);
      const contentRight = cb.right - parseFloat(cs.paddingRight);
      for (const b of card.querySelectorAll('button, [role="button"]')) {
        const bb = b.getBoundingClientRect();
        if (!bb.width || !bb.height) continue;
        const rg = document.createRange(); rg.selectNodeContents(b);
        const lines = Array.from(rg.getClientRects()).filter((x) => x.width > 0);
        const paintOver = lines.reduce((m, x) => Math.max(m, Math.round(x.right - bb.right)), 0);
        out.push({ cid, id: b.id || String(b.className).slice(0, 14), text: (b.textContent || '').trim().slice(0, 22),
          w: Math.round(bb.width), over: Math.round(bb.right - contentRight), paintOver, contentW: Math.round(contentRight - cb.left - parseFloat(cs.paddingLeft)) });
      }
    }
    return out;
  }, CARDS);

  const dl = await p.evaluate(() => {
    const b = document.getElementById('dlInfoBtn');
    if (!b || !b.getClientRects().length) return null;
    const bb = b.getBoundingClientRect();
    const rg = document.createRange(); rg.selectNodeContents(b);
    const lines = Array.from(rg.getClientRects()).filter((x) => x.width > 0);
    const paintOver = lines.reduce((m, x) => Math.max(m, Math.round(x.right - bb.right)), 0);
    return { id: 'dlInfoBtn', text: (b.textContent || '').trim().slice(0, 22), w: Math.round(bb.width), paintOver };
  });

  const seen = r.filter((e) => !e.missing);
  assert.ok(dl, 'the download info control must be on screen: ' + JSON.stringify(r.filter((x) => x.id === 'dlInfoBtn')));
  if (dl) {
    assert.ok(dl.paintOver <= 1, 'control clipped its own label: #dlInfoBtn "' + dl.text + '" ' + dl.paintOver + 'px past its own box (' + dl.w + 'px wide)');
  }
  assert.ok(seen.length >= 10, 'expected the card controls to be on screen, saw ' + seen.length + ': ' + JSON.stringify(r.filter((e) => e.missing)));
  const table = [];
  for (const e of seen) {
    table.push(e.id + ' ' + e.w + '/' + e.contentW + (e.over > 1 ? ' +' + e.over : ''));
    assert.ok(e.over <= 1, 'control sticks out of its card at a 160px viewport: ' + e.cid + ' #' + e.id + ' "' + e.text + '" ' + e.over + 'px past the card content box (' + e.w + 'px in ' + e.contentW + 'px)');
    assert.ok(e.paintOver <= 1, 'control clipped its own label: ' + e.cid + ' #' + e.id + ' "' + e.text + '" ' + e.paintOver + 'px past its own box');
  }

  console.log('PASS round8316: ' + seen.length + ' card controls fit their card and their label at a 160px viewport, plus ' + (dl ? 'dlInfoBtn ' + dl.w + 'px' : 'no dlInfoBtn on screen') + ' | ' + table.join(' | '));
  process.exit(0);
}).catch((e) => { console.error(e); process.exit(1); });
