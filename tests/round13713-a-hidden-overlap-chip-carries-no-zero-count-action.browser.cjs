// GUARD-BUDGET: 60 s - two loads of the real library store.
// Round 13713 (lane 13): a hidden overlap chip carries no zero-count action.
//
// The Watch later overlap card draws "Remove N queued videos from Watch later" and "Remove N favourites from Watch later", and
// hides a chip when its count is zero. The label was written before the hidden flag was read, so a card with nothing
// overlapping stored "Remove 0 queued videos from Watch later" in a control that is not on screen. This pins both states on the
// real store: nothing overlapping means hidden and no action text; one overlap means shown, with the count in the name.
const assert = require('node:assert/strict');

const card = (p) => p.evaluate(() => {
  const c = document.getElementById('laterOverlapCard');
  if (!c) return null;
  c.open = true; c.dispatchEvent(new Event('toggle'));
  const q = document.getElementById('loQ'), f = document.getElementById('loF');
  return { q: { hidden: q.hidden, text: q.textContent.trim() }, f: { hidden: f.hidden, text: f.textContent.trim() } };
});

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => localStorage.setItem('vp-library.v1', JSON.stringify({
    hist: [], favs: [], queue: [{ id: '9bZkp7q19f0', title: 'Beta two', dur: 300 }],
    later: [{ id: 'dQw4w9WgXcQ', title: 'Alpha one', dur: 300 }] })));
  await p.reload();
  await p.waitForTimeout(2200);
  let s = await card(p);
  assert.ok(s, 'the overlap card is on the page');
  assert.equal(s.q.hidden, true, 'with nothing queued in Watch later the chip is hidden, saw ' + JSON.stringify(s.q));
  assert.equal(s.q.text, '', 'a hidden chip carries no action text, saw ' + JSON.stringify(s.q.text));
  assert.equal(s.f.hidden, true, 'with no favourite in Watch later the chip is hidden, saw ' + JSON.stringify(s.f));
  assert.equal(s.f.text, '', 'a hidden chip carries no action text, saw ' + JSON.stringify(s.f.text));

  // the working state still names its count
  await p.evaluate(() => {
    const lib = JSON.parse(localStorage.getItem('vp-library.v1'));
    lib.later.push({ id: '9bZkp7q19f0', title: 'Beta two', dur: 300 });
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  });
  await p.reload();
  await p.waitForTimeout(2200);
  s = await card(p);
  assert.equal(s.q.hidden, false, 'one queued video in Watch later shows the chip, saw ' + JSON.stringify(s.q));
  assert.equal(s.q.text, 'Remove 1 queued video from Watch later', 'the shown chip names its one video, saw ' + JSON.stringify(s.q.text));
  console.log('overlap chips: hidden and silent at zero, named when shown');
}).catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
