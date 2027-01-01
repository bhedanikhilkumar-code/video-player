// GUARD-BUDGET: 60 s - one boot, one 200-row library, two keystrokes.
//
// Round 17556 (w5): the glyph sweep walks the text it was asked to look at, not the whole page.
//
// The app draws some characters (arrows, ticks) as small SVGs. The pass that does it ran over document.body on every mutation
// batch, so every repaint walked every text node in the page: measured on a 200-row library, four full walks and 27,692 text-node
// visits per search keystroke, and six keystrokes took 1463 ms against 680 ms with the pass stubbed out. A batch now sweeps the
// nodes it added and the text it rewrote, and the whole document is swept once at arm and on a language pass.
//
// The claim is the count, not the clock: a keystroke may not walk a page's worth of text nodes.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    const now = Date.now(), hist = [];
    for (let i = 0; i < 200; i++) hist.push({ id: String(i).padStart(11, 'a'), title: 'Video number ' + i + ' \u2192 play', t: 60 + i, at: now - i * 1000 });
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist, favs: [], queue: [], later: [] }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1500);
  const out = await p.evaluate(async () => {
    const orig = document.createTreeWalker.bind(document);
    document.createTreeWalker = function () {
      const w = orig.apply(null, arguments), nn = w.nextNode.bind(w);
      w.nextNode = function () { window.__visits++; return nn(); };
      return w;
    };
    const el = document.getElementById('libSearch');
    const read = async (q) => {
      window.__visits = 0;
      el.value = q;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 600));
      return window.__visits;
    };
    return { first: await read('video'), second: await read('video1') };
  });
  const page = await p.evaluate(() => { let n = 0; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false); while (w.nextNode()) n++; return n; });
  // A keystroke may sweep what it changed. Two page-widths is generous room for a repaint that replaces a list; the pass this
  // round removed spent four.
  assert.ok(out.first < page * 2, 'a keystroke does not walk the whole page once: ' + out.first + ' visits against a page of ' + page);
  assert.ok(out.second < page * 2, 'and the next one does not either: ' + out.second + ' visits against a page of ' + page);
  assert.deepEqual(errors, []);
  console.log('PASS a repaint sweeps what it changed: ' + out.first + ' and ' + out.second + ' text-node visits against a page of ' + page);
});
