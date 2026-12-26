// Round 10094 (worker 11): one filter named speaks of one filter.
//
// filterSentence8993 builds the line over an emptied list out of the filters that are doing the emptying. It can name one of
// them while two are on - the one whose removal would let a row through - and then it still said "these filters" and "Turn one
// off". Round 10028 and 10029 set the shape for the same break: when the thing is one, say one, and name it. The card under
// the list also has to keep recognising the line, or round 8994's rule breaks and the same fact is said twice.
//
// Mutation check: drop the singular branch and the first assertion goes red; drop the singular prefix from the card check and
// the third goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

function sliceFn(src, name) {
  const start = src.indexOf('function ' + name + '(');
  assert.ok(start > 0, name + ' is where this test expects it');
  let i = src.indexOf('{', start), depth = 0;
  for (; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') { depth--; if (depth === 0) { i++; break; } }
  }
  return src.slice(start, i);
}
const code = ['filterNames8993', 'chipOrder8993', 'filterSentence8993', 'filterCardSpeaks8994']
  .map((n) => sliceFn(html, n)).join('\n');

function ctxWith(emptyText) {
  return vm.createContext({
    TR_MSG: {},
    document: { getElementById: () => null },
    lib: { favs: [{}], later: [], hist: [] },
    favEmptyMsg5608: () => emptyText, laterEmptyMsg: () => "", histEmptyMsg5607: () => "",
    T: (x) => x
  });
}

const rows = [{}];
// Two filters on, but only the first one is what empties the list: a row would survive the second.
const active = [{ name: 'Only rated', ok: () => false }, { name: 'Hide shorts', ok: () => true }];

// 1. One filter named: the line speaks of one filter, not of filters, and says how to undo it.
const one = ctxWith("");
vm.runInContext(code, one);
const oneLine = one.filterSentence8993(rows, active);
assert.ok(!/these filters/.test(oneLine), 'one filter is not "these filters": ' + JSON.stringify(oneLine));
assert.ok(!/Turn one off/.test(oneLine), 'and not "Turn one off": ' + JSON.stringify(oneLine));
assert.ok(/filter/.test(oneLine) && /Only rated/.test(oneLine), 'and it still names it: ' + JSON.stringify(oneLine));

// 2. Two filters named: the plural line is untouched.
const two = ctxWith("");
vm.runInContext(code, two);
const twoLine = two.filterSentence8993(rows, [{ name: 'Only rated', ok: () => false }, { name: 'Hide shorts', ok: () => false }]);
assert.ok(/these filters/.test(twoLine) && /Turn one off/.test(twoLine), 'two filters keep the plural line: ' + JSON.stringify(twoLine));

// 3. The card under the list recognises the singular line too, so the same fact is not said twice.
const card = ctxWith(oneLine);
vm.runInContext(code, card);
assert.equal(card.filterCardSpeaks8994(), true, 'the card sees the singular line as its own');

// 4. And still recognises the plural line.
const card2 = ctxWith(twoLine);
vm.runInContext(code, card2);
assert.equal(card2.filterCardSpeaks8994(), true, 'the card sees the plural line as its own');

console.log('PASS one filter named speaks of one filter');
