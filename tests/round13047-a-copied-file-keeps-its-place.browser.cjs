// Round 13047 (w3-storage): a copied file keeps the place it was left at.
//
// A saved place is keyed "file:<name>|<size>|<modified>", and a copy, a re-download or a sync gives the same video a new
// modified time - so the identity misses and the person starts at 0:00 while the shelf still shows where they were and the
// app's own sentence is "Pick the same file again - it will continue where you stopped". The name and the size are the
// parts a copy does not change, so the resume adopts the most recent place stored under them, the way
// __vpAdoptLegacy7548 adopts one stored under the bare name.
//
// Why this guard reads the rule rather than opening a file: measured in this harness, a place seeded for a local file is
// never applied on open - not through the file input, and not through window.vpPlayUrl with a matching key - while a manual
// seek to the same second sticks, so the element is not the obstacle. The resume path cannot be driven here, so the rule is
// a plain function of the store and the key, and the guard drives that function and pins the caller that asks it. The wiring assertion below is as important as the rule: a refactor that leaves the rule in place and unused would
// pass every case. The four
// cases are the ones a later change can break: the exact identity still wins, a copy adopts, a same-name file of a
// different size inherits nothing, and a place past the end is refused by the usability rule the resume already uses.
const assert = require('node:assert/strict');

const src = require('./page-source.cjs')();

function adoptSource() {
  const marker = 'window.__vpAdoptSameFile13047 = function';
  const i = src.indexOf(marker);
  assert.ok(i >= 0, 'the adoption rule is in the page');
  const start = src.indexOf('function', i);
  let j = src.indexOf('{', start), depth = 0;
  for (; j < src.length; j++) { if (src[j] === '{') depth++; else if (src[j] === '}') { depth--; if (!depth) break; } }
  return src.slice(start, j + 1);
}

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const out = await p.evaluate(({ fnSrc, page }) => {
    const adopt = new Function('return (' + fnSrc + ')')();
    const T = 1700000000000, SIZE = 480044, NAME = 'saved-place.wav';
    const k = (lm, size) => 'file:' + NAME + '|' + String(size || SIZE) + '|' + String(lm);
    return {
      exactOnly: adopt({ [k(T + 1)]: { t: 12, a: 1 } }, k(T + 1)),
      copy: adopt({ [k(T + 1)]: { t: 12, a: 5 }, [k(T + 2)]: { t: 18, a: 9 } }, k(T + 3)),
      newer: adopt({ [k(T + 1)]: { t: 12, a: 9 }, [k(T + 2)]: { t: 18, a: 5 } }, k(T + 3)),
      otherSize: adopt({ [k(T + 1, SIZE + 1000)]: { t: 14, a: 9 } }, k(T + 3)),
      pastEnd: adopt({ [k(T + 1)]: { t: 29, a: 9 } }, k(T + 3)),
      usable29: window.__vpPosUsable8215(29, 30),
      usable12: window.__vpPosUsable8215(12, 30),
      wired: page.indexOf('__vpAdoptSameFile13047(m, posKey)') >= 0,
    };
  }, { fnSrc: adoptSource(), page: src });

  assert.ok(out.wired, 'the resume asks the rule when the exact identity has nothing');
  assert.equal(out.exactOnly, null, 'nothing is adopted when the only place is the exact identity');
  assert.deepEqual(out.copy, { key: 'file:saved-place.wav|480044|' + (1700000000000 + 2), t: 18 },
    'a copy adopts the most recent place under the same name and size (' + JSON.stringify(out.copy) + ')');
  assert.equal(out.newer.t, 12, 'and most recent is the latest activity, not the largest saved second (' + JSON.stringify(out.newer) + ')');
  assert.equal(out.otherSize, null, 'a same-name file of a different size inherits nothing (' + JSON.stringify(out.otherSize) + ')');
  assert.ok(out.pastEnd && out.pastEnd.t === 29, 'a place past the end of the file is found (' + JSON.stringify(out.pastEnd) + ')');
  assert.equal(out.usable29, false, 'and the resume refuses it, so the file starts at the beginning');
  assert.equal(out.usable12, true, 'while a place inside the file is used');

  console.log('PASS a copied file keeps the place it was left at (exact wins, copy adopts, other size does not, past the end is refused)');
}).catch((e) => { console.error(e); process.exitCode = 1; });
