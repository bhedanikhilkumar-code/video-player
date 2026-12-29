// Round 9806 (w15): a clear written as `textContent = ""` was a no-op on any element whose children are elements,
// so the link box's suggestion list kept every video it had ever offered.
//
// Round 8322's no-op guard skips a write whose value the node already reads. For `textContent` that read is the
// concatenated text of the descendants - and an `<option value="..." label="...">` has no text at all, so a
// datalist full of options reads "" and every `dl.textContent = ""` was skipped as "already that". Measured on the
// tip: a datalist with three options reads "", and clearing it left all three in place.
//
// Row 1 is the shape, in isolation: clear a container of element children and it is empty afterwards.
// Row 2 is the surface: three saved videos offer three suggestions, not six.
// Row 3 is the session: five library repaints do not grow the list.
// Row 4 is the guard's own promise, kept: an identical text write on a text-only node still changes nothing.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const seed = (n) => Array.from({ length: n }, (_, i) => ({
  id: ('h' + i.toString(36) + 'abcdefghijklmnop').slice(0, 11),
  title: 'Saved video ' + i,
  ts: Date.now() - i * 60000, t: 30, dur: 600,
}));

harness(async ({ p, boot }) => {
  // Row 1: the shape the guard gets wrong.
  const shape = await p.evaluate(() => {
    const d = document.createElement('datalist');
    document.body.appendChild(d);
    for (let i = 0; i < 3; i++) { const o = document.createElement('option'); o.value = 'v' + i; d.appendChild(o); }
    const before = d.childElementCount;
    const reads = d.textContent;
    d.textContent = '';
    const after = d.childElementCount;
    d.remove();
    return { before, reads, after };
  });
  assert.strictEqual(shape.before, 3, 'the fixture did not build three options');
  assert.strictEqual(shape.reads, '', 'an option list does not read as empty text any more - re-read this round before trusting it');
  assert.strictEqual(shape.after, 0, 'clearing a container of element children left ' + shape.after + ' of 3 behind: textContent = "" was skipped as a no-op');

  // Row 2 and 3: the suggestion list on a real library.
  await p.evaluate((rows) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: rows, favs: [], later: [], queue: [] }));
  }, seed(3));
  await boot();
  const read = () => p.evaluate(() => {
    const d = document.getElementById('linkSuggest');
    if (!d) return null;
    const vals = [...d.children].map((o) => o.value);
    return { n: vals.length, distinct: new Set(vals).size, vals };
  });
  const atBoot = await read();
  assert.ok(atBoot, 'the link box has no suggestion list at all');
  assert.strictEqual(atBoot.n, atBoot.distinct, 'three saved videos offered ' + atBoot.n + ' suggestions, ' + (atBoot.n - atBoot.distinct) + ' of them repeats: ' + JSON.stringify(atBoot.vals));

  for (let i = 0; i < 5; i++) await p.evaluate(() => window.renderLib());
  const afterRepaints = await read();
  assert.strictEqual(afterRepaints.n, atBoot.n, 'five library repaints grew the suggestion list from ' + atBoot.n + ' to ' + afterRepaints.n);

  // Row 4: the guard's own promise still holds - an identical text write on a text-only node is skipped.
  const idle = await p.evaluate(() => new Promise((res) => {
    const b = document.getElementById('clearLinkBtn');
    b.textContent = 'Clear link';
    let n = 0;
    const obs = new MutationObserver((l) => { n += l.length; });
    obs.observe(b, { childList: true, characterData: true, subtree: true });
    b.textContent = 'Clear link';
    setTimeout(() => { obs.disconnect(); res(n); }, 120);
  }));
  assert.strictEqual(idle, 0, 'the same text written twice on a text-only button produced ' + idle + ' mutations, so the no-op guard stopped doing its job');

  console.log('PASS round9806: a clear clears (3 of 3 gone), three saved videos offer three suggestions, five repaints add none, and an identical text write is still skipped');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
