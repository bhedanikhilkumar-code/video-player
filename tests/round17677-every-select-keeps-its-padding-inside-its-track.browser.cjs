// Round 17677 (lane w11): every select keeps its padding inside its track, and its own text inside itself.
//
// index.html holds every select at box-sizing:content-box on purpose (a select draws its own padding and keeps its native
// look), but a select that sits in a grid or flex track at width:100% puts that padding outside the track. Round 17664
// fixed the field rows whose select sits in a label; these five are the same defect one container over and were measured
// on the base at 390px: csLine263 and csOp263 inside the r239 card, mediaExportSource349 and mediaExportFormat349 inside
// the export card, and mediaCollectionSource349 inside its form - each 45 to 46px past its parent's content box.
//
// The second half is the control this round must not break: a select that sizes to its own text may not be clipped by the
// change (scrollWidth past clientWidth means the words no longer fit), and the label above each of these selects keeps the
// row's width (the five labels are display:block rows of their own, so the rule may not take their room either).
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
  const scan = () => p.evaluate(() => {
    const over = [], clipped = [], seen = [];
    document.querySelectorAll('select').forEach((s) => {
      const b = s.getBoundingClientRect(); if (!b.width) return;
      const par = s.parentElement; if (!par) return;
      const pcs = getComputedStyle(par), pb = par.getBoundingClientRect();
      const right = pb.right - (parseFloat(pcs.paddingRight) || 0);
      seen.push(s.id || '(no id)');
      if (b.right > right + 1) over.push({ id: s.id || '(no id)', right: Math.round(b.right), parentRight: Math.round(right), over: Math.round(b.right - right) });
      if (s.scrollWidth > s.clientWidth + 1) clipped.push({ id: s.id || '(no id)', scrollW: s.scrollWidth, clientW: s.clientWidth, text: (s.options[s.selectedIndex] || {}).text || '' });
    });
    return { over, clipped, seen: seen.length };
  });
  const labels = await p.evaluate(() => {
    const out = [];
    ['mediaExportSource349', 'mediaExportFormat349', 'mediaCollectionSource349', 'csLine263', 'csOp263'].forEach((id) => {
      const s = document.getElementById(id); if (!s) { out.push({ id, missing: true }); return; }
      const par = s.parentElement, pcs = getComputedStyle(par), pb = par.getBoundingClientRect();
      const lab = par.querySelector('label');
      if (!lab) { out.push({ id, label: null }); return; }
      const lb = lab.getBoundingClientRect();
      out.push({ id, w: Math.round(lb.width), right: Math.round(lb.right), rowRight: Math.round(pb.right - (parseFloat(pcs.paddingRight) || 0)), text: lab.textContent.trim().slice(0, 24) });
    });
    return out;
  });
  const base = await scan();
  assert.ok(base.seen >= 5, 'the page draws the selects this round measured: ' + base.seen);
  assert.deepEqual(base.over, [], 'no visible select hangs out of its parent: ' + JSON.stringify(base.over));
  assert.deepEqual(base.clipped, [], 'and no visible select has lost the room its own text needs: ' + JSON.stringify(base.clipped));
  // and the same holds once the cards that hold them are opened, where fit() (round 423) also runs
  const opened = await p.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    ['r263-card', 'faq'].forEach((cls) => { document.querySelectorAll('details.' + cls).forEach((d) => { if (!d.open) d.open = true; }); });
    await wait(1400);
    return true;
  });
  const after = await scan();
  assert.deepEqual(after.over, [], 'with those cards open, no visible select hangs out of its parent: ' + JSON.stringify(after.over));
  assert.deepEqual(after.clipped, [], 'with those cards open, no visible select is clipped: ' + JSON.stringify(after.clipped));
  labels.forEach((l) => {
    if (!l || l.missing || !l.w) return;
    assert.ok(l.right <= l.rowRight + 1, 'the label above ' + l.id + ' keeps the row\'s width after the rule ("' + l.text + '" right edge ' + l.right + ' against the row ' + l.rowRight + ')');
  });
  console.log('PASS every visible select sits inside its track and keeps its own text (' + base.seen + ' selects, closed and open, overflow ' + base.over.length + ' -> ' + after.over.length + ', clipped ' + base.clipped.length + ' -> ' + after.clipped.length + ')');
});
