// Round 14192 (w11): a Clear that would remove nothing does not ask to remove nothing.
//
// Watch later's Clear and the history's Clear both open a confirm built from the list's length, and neither checks the
// list first. On an empty list the dialog reads "Clear Watch later? 0 videos will be removed." - a question about
// removing nothing, over a control that is still visible and still enabled. The queue's Clear answers "The queue is
// already empty." and the favourites' Clear says "No favourites yet.", so the two silent ones get the same answer.
//
// Mutation check: take either empty check out and the first two assertions go red.
const assert = require('node:assert/strict');
const html = require('./page-source.cjs')();

const LATER = 'if (!lib.later.length) { toast(T("Watch later is already empty.")); return; }';
const HIST = 'if (!lib.hist.length) { toast(T("The history is already empty.")); return; }';

// Round NNNN (w5), from the w2 red list: this pinned the whole sentence, and the confirm grew a pinned-video clause after
// the round that added pins to the watch-later list - "Clear Watch later? {n} videos will be removed, including {m} pinned
// videos." The claim is that the empty check comes BEFORE the question, not that the question never grew, so the confirm is
// found by its opening words.
function beforeConfirm(opening, countPhrase) {
  const at = html.indexOf(opening);
  assert.ok(at > 0, 'the confirm that counts ' + countPhrase + ' is where this test expects it');
  const head = html.lastIndexOf('addEventListener("click"', at);
  assert.ok(head > 0, 'and it still hangs off a click');
  return html.slice(head, at);
}

assert.ok(beforeConfirm('Clear Watch later? ', 'the watch-later list').indexOf(LATER) >= 0,
  'clearing an empty Watch later says it is already empty instead of asking');
assert.ok(beforeConfirm('Clear the history? ', 'the history').indexOf(HIST) >= 0,
  'clearing an empty history says it is already empty instead of asking');

const rows = [
  ['Watch later is already empty.', /[\u0900-\u097F]/, /[\u0A80-\u0AFF]/],
  ['The history is already empty.', /[\u0900-\u097F]/, /[\u0A80-\u0AFF]/]
];
for (const [key, hi, gu] of rows) {
  const at = html.indexOf('"' + key + '": [');
  assert.ok(at > 0, 'the answer has its own row: ' + key);
  const row = html.slice(at, html.indexOf(']', at));
  const quoted = row.match(/"([^"]*)"/g).slice(1).map((q) => q.slice(1, -1));
  assert.ok(quoted.length >= 2, 'with a Hindi and a Gujarati column: ' + key);
  assert.match(quoted[0], hi, 'the Hindi row is Hindi: ' + quoted[0]);
  assert.match(quoted[1], gu, 'the Gujarati row is Gujarati: ' + quoted[1]);
}

// the two other Clears keep the answers they already had
assert.ok(html.indexOf('T("The queue is already empty.")') > 0, 'the queue keeps its answer');
assert.ok(html.indexOf('No favourites yet.') > 0, 'and the favourites keep theirs');

console.log('PASS an empty Watch later and an empty history answer instead of asking to remove nothing');
