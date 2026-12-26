// GUARD-BUDGET: 20 s - one pass over the assembled page, no vm.
//
// Round 13758 (w3-storage): rounds 13712 and 13737 made the playback queue's cap and Watch later's cap one number each, and
// swept the sentences that refuse at them. They missed the two lines a restore prints: the summary says "Not added because
// the queue is full at {n}: 3." and passes the number through .replace("{n}", 50), so the cap was still typed - twice for the
// queue and twice for Watch later, once in the restore and once in its preview. A cap that moved would have left those two
// lines naming the old number while the lists refused at the new one.
const assert = require('node:assert/strict');
const html = require('./page-source.cjs')();

const declared = [...html.matchAll(/var QUEUE_CAP\s*=\s*(\d+);/g), ...html.matchAll(/var LATER_CAP\s*=\s*(\d+);/g)];
assert.equal(declared.length, 2, 'both caps are declared: ' + declared.length);

const QUEUE_SENTENCE = 'Not added because the queue is full at {n}: ';
const LATER_SENTENCE = 'Not added because Watch later is full at {n}: ';

for (const [name, sentence, constant] of [['queue', QUEUE_SENTENCE, 'QUEUE_CAP'], ['Watch later', LATER_SENTENCE, 'LATER_CAP']]) {
  const escaped = sentence.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const literal = [...html.matchAll(new RegExp('"' + escaped + '"\\s*\\)\\.replace\\("\\{n\\}",\\s*(\\d+)\\)', 'g'))];
  assert.equal(literal.length, 0, 'the restore line for the ' + name + ' types its cap: '
    + JSON.stringify(literal.slice(0, 3).map((m) => m[0].slice(-40))));
  const reads = html.split('"' + sentence + '").replace("{n}", ' + constant + ')').length - 1;
  assert.ok(reads >= 1, 'the restore line for the ' + name + ' reads ' + constant + ', found ' + reads);
}

assert.match(html, /"Not added because the queue is full at \{n\}: "/, 'the queue sentence keeps its shape');
assert.match(html, /"Not added because Watch later is full at \{n\}: "/, 'the Watch later sentence keeps its shape');

// The other lists still type their caps - notes, channels, lyrics, recent files, the bin, a playlist's videos. They have no
// constant yet, and counting them here is the point: the next round in this lane gives each one the same treatment rather
// than leaving a reader to guess whether the silence means "checked" or "not looked at".
const others = [...html.matchAll(/Not added because [^"]*\{n\}[^"]*"\)\.replace\("\{n\}",\s*(\d+)\)/g)].length;
// Round 14096: the count is the report, not a floor. Other lanes have given most of these lists a constant since this
// guard was written, so a fixed floor went red on progress. What matters is that the two caps above are not among them.
// Round 14174: the last list that typed its cap reads the constant now, so the count is zero and that is the rule.
assert.equal(others, 0, 'no restore line types its cap any more, found ' + others + ': ' + JSON.stringify([...html.matchAll(/"(Not added because [^"]*\{n\}[^"]*)"\)\.replace\("\{n\}",\s*(\d+)\)/g)].map((m) => m[1] + ' -> ' + m[2])));

// Round 14559 (w3-storage): the four stores whose caps were typed above have a constant now, and both ends name it - the cleaner, the writer's
// refusal and the merge that refuse, and the sentence the restore and the preview print. Changing the number in the one
// declaration moves all of them together, which is what the round above asked for and what the base could not do: there
// the restore line carried its own number, so the two could disagree the moment a cap moved.
for (const [name, value, sentences] of [['SHELF_CAP', 20, 2], ['MPOS_CAP', 20, 2], ['MCOLL_CAP', 8, 2], ['DL_HIST_CAP', 10, 1]]) {
  const decl = [...html.matchAll(new RegExp('var ' + name + ' = (\\d+);', 'g'))];
  assert.equal(decl.length, 1, name + ' is declared once: ' + decl.length);
  assert.equal(Number(decl[0][1]), value, name + ' still holds ' + value);
  const reads = html.split('.replace("{n}", ' + name + ')').length - 1;
  assert.equal(reads, sentences, name + ' is read by the restore line and the preview: ' + reads);
  const uses = html.split(name).length - 1;
  assert.ok(uses >= 3, name + ' is read where it refuses and where the store is trimmed, not only declared: ' + uses);
}
assert.match(html, /\.replace\("\{n\}", window\.__vpRecentMax12836\)/, 'the recent files line reads the shelf\'s own cap');
const typedLists = [...html.matchAll(/"(Not added because [^"]*\{n\}[^"]*)"\)\.replace\("\{n\}",\s*(\d+)\)/g)]
  .map((m) => m[1] + ' -> ' + m[2]);
assert.ok(!typedLists.some((t) => /queue is full at/i.test(t)), 'the queue line still types its cap: ' + JSON.stringify(typedLists));
assert.ok(!typedLists.some((t) => /Watch later is full at/i.test(t)), 'the Watch later line still types its cap: ' + JSON.stringify(typedLists));

console.log('PASS the restore summary reads the queue cap and the Watch later cap instead of typing them, and '
  + others + ' other list lines are still counted as typed');
