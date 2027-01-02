// Round 17664 (lane w11): a select that sits in a label field keeps its padding inside its track.
//
// index.html holds every select at box-sizing:content-box on purpose, but a field row puts its select in a grid or flex
// track at width:100%, so the select's padding landed outside the track. Measured on the base at 390px, the search
// builder's three dropdowns sat in a 294px row as 340px boxes whose right edge was 46px past the row, at the viewport
// edge, until fit() (round 423) fitted them when the card was opened. The field's own text input was already inside the
// row, so the row is right and the select was the one that hung out.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [], playlists: [] }));
  });
  await boot();
  await p.waitForTimeout(1500);
  const out = await p.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const card = document.getElementById('searchBuilder487');
    if (!card) throw new Error('the search builder card is not on the page');
    const read = () => {
      const row = card.querySelector('.sb-field487');
      const rb = row.getBoundingClientRect();
      const box = (id) => { const el = document.getElementById(id); if (!el) return null; const b = el.getBoundingClientRect(); return { id, w: Math.round(b.width), right: Math.round(b.right), left: Math.round(b.left) }; };
      /* A field select that already fits its row on the base: the clip card's two, which take their width from their own
         text rather than width:100%. They are the control this round must not disturb. */
      const others = ['clipFmt586', 'clipRes587'].map((id) => { const el = document.getElementById(id); if (!el) return null; const b = el.getBoundingClientRect(); const lb = el.parentElement.getBoundingClientRect(); return { id, right: Math.round(b.right), rowRight: Math.round(lb.right), scrollW: el.scrollWidth, clientW: el.clientWidth, text: (el.options[el.selectedIndex] || {}).text || '' }; });
      return { rowRight: Math.round(rb.right), rowW: Math.round(rb.width), rowLeft: Math.round(rb.left),
        selects: ['sbList487', 'sbProgress487', 'sbLength487'].map(box), others, vw: window.innerWidth };
    };
    const res = { closed: read(), open: card.open };
    card.querySelector('summary').click();
    await wait(1400);
    res.opened = read();
    res.openAfter = card.open;
    return res;
  });
  const line = (o) => 'row ' + o.rowLeft + '..' + o.rowRight + ' (' + o.rowW + ') selects ' + o.selects.map((s) => s ? s.left + '..' + s.right + ' (' + s.w + ')' : 'missing').join(', ');
  assert.equal(out.open, false, 'the search builder card starts closed, which is the state a person sees first');
  assert.equal(out.closed.others.filter(Boolean).length, 2, 'the two field selects that already fit are on the page: ' + JSON.stringify(out.closed.others));
  const roomy = (s, where) => {
    assert.ok(s.right <= s.rowRight + 1, s.id + ' still fits its row ' + where + ', as it did before this round: right edge ' + s.right + ' against ' + s.rowRight);
    /* Main's control for this round: a select that sizes to its own text must still have room for that text after the
       rule - border-box may not take the space the words need. A clipped select reports a scrollWidth past its clientWidth. */
    assert.ok(s.scrollW <= s.clientW, s.id + ' keeps room for its own text ' + where + ': "' + s.text + '" needs ' + s.scrollW + 'px inside ' + s.clientW + 'px');
  };
  out.closed.others.forEach((s) => roomy(s, 'while the card is closed'));
  out.opened.others.forEach((s) => roomy(s, 'once the card is open'));
  out.closed.selects.forEach((s) => {
    assert.ok(s, 'the three dropdowns are on the page');
    assert.ok(s.right <= out.closed.rowRight + 1, s.id + ' keeps its padding inside the row: right edge ' + s.right + ' against the row right edge ' + out.closed.rowRight + ' (' + line(out.closed) + ')');
  });
  out.opened.selects.forEach((s) => {
    assert.ok(s.right <= out.opened.rowRight + 1, 'and still fits once the card is opened: ' + s.id + ' right edge ' + s.right + ' against ' + out.opened.rowRight + ' (' + line(out.opened) + ')');
  });
  console.log('PASS a field select keeps its padding inside its track (' + line(out.closed) + '; opened ' + line(out.opened) + ')');
});
