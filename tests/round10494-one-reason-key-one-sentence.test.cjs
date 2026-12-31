/* Round 10494 (w2): one reason key, one line, one sentence.

   Round 10493 found why the lyrics hint could never be reworded: three vpWhyCard declarations shared the reason key
   "lyrics-open", they share one line, and each card's observer rewrites that line from its own sentence. When two of
   them disagree the writes never settle, and the tab is killed before DOMContentLoaded with no pageerror - a boot
   failure with no error and no test, which is the worst shape a failure can have.

   This is the guard that class in needs: every vpWhyCard declaration in the page the browser assembles is read, grouped
   by its reason key, and a key that carries more than one sentence fails by name. The checker proves itself before it is
   trusted: it is run over a synthetic source that carries a disagreement and has to report it.

   What it cannot see: a card whose sentence is a function (that is one declaration, and the function's own stability is
   a different question), and a key shared through a variable rather than a literal. */
const assert = require('node:assert/strict');
const pageSource = require('./page-source.cjs');

// vpWhyCard(card, <sentence>, "<key>", ...) - the sentence is a string literal or a function expression.
function sentencesByKey(source) {
  const out = new Map();
  const re = /vpWhyCard\(\s*[A-Za-z_$][\w$]*\s*,\s*("(?:[^"\\]|\\.)*"|function\b)/g;
  let m;
  while ((m = re.exec(source))) {
    const rest = source.slice(m.index, m.index + 4000);
    const key = /,\s*"([\w-]+)"\s*,/.exec(rest.slice(m[1].length));
    if (!key) continue;
    const sentence = m[1] === 'function' ? '<a function>' : m[1];
    if (!out.has(key[1])) out.set(key[1], new Set());
    out.get(key[1]).add(sentence);
  }
  return out;
}

const source = pageSource();
const byKey = sentencesByKey(source);
assert.ok(byKey.size > 20, 'the page has why-cards to read, found ' + byKey.size + ' reason keys');
assert.ok(byKey.has('lyrics-open'), 'and the key this round is about is among them');

// the checker, proved before it is believed
const synthetic = 'window.vpWhyCard(card, "Load a video first.", "lyrics-open", "#a"); window.vpWhyCard(card, "Open a video, then type the lyrics.", "lyrics-open", "#b");';
const probe = sentencesByKey(synthetic);
assert.equal(probe.get('lyrics-open').size, 2, 'the checker sees two sentences on one key when they are there');
assert.equal(sentencesByKey('window.vpWhyCard(card, "Same.", "k", "#a"); window.vpWhyCard(card, "Same.", "k", "#b");').get('k').size, 1, 'and one when they agree');

const split = [...byKey.entries()].filter(([, set]) => set.size > 1)
  .map(([key, set]) => key + ': ' + [...set].join(' | '));
assert.deepEqual(split, [], 'every reason key carries one sentence, so no two cards can write into each other\'s line: ' + split.join(' ;; '));
console.log('PASS ' + byKey.size + ' reason keys, one sentence each');
