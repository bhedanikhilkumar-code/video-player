// GUARD-BUDGET: 25 s - three vm runs of toggleLater, about a second.
//
// Round 13737 (w3-storage): Watch later's cap was a number typed in the comparisons and again in ten sentences that refuse or
// report at it - "Watch later is full (50 videos). Remove one first.", "left out - Watch later is full at 50.", "Watch later
// stops at 50." - and nothing tied the two together. Round 13712 did this for the playback queue; this is the same rule for
// the other list, and the same way of proving it: run the refusal at three different caps and read the number back.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

const declared = [...html.matchAll(/var LATER_CAP\s*=\s*(\d+);/g)].map((m) => Number(m[1]));
assert.equal(declared.length, 1, 'Watch later cap is declared once, not ' + declared.length + ' times');
const CAP = declared[0];
assert.ok(CAP > 0, 'and it is a number: ' + CAP);

const start = html.indexOf('function toggleLater(');
assert(start >= 0, 'the Watch later chip is in the page');
let i = html.indexOf('{', start), depth = 0, end = -1;
for (; i < html.length; i++) {
  if (html[i] === '{') depth++;
  else if (html[i] === '}') { depth--; if (depth === 0) { end = i + 1; break; } }
}
assert(end > start, 'and its body is closed');
const SRC = html.slice(start, end);

function save(saved, cap) {
  const later = [];
  for (let n = 0; n < saved; n++) later.push({ id: 'l' + n, title: 'Saved ' + n });
  const refused = [];
  const said = [];
  const box = {
    lib: { later: later, queue: [], favs: [] },
    LATER_CAP: cap,
    findIn: (list, id) => list.findIndex((x) => x.id === id),
    T: (s) => s,
    saveLib: () => true,
    renderLib: () => {},
    titleFor: () => 'title',
    fetchTitle: () => {},
    vpPop: () => {},
    laterBtn: {},
    toast: (t) => said.push(t),
    window: { toastFail9064: (t) => refused.push(t) },
  };
  vm.runInNewContext('(' + SRC + ')("brand-new")', box);
  return { refused, said, saved: box.lib.later.length };
}

for (const cap of [3, 7, CAP]) {
  const full = save(cap, cap);
  assert.equal(full.saved, cap, 'a full list of ' + cap + ' is left at ' + full.saved + ' when the chip is pressed');
  assert.ok(full.refused.length, 'the chip refuses to add a ' + (cap + 1) + 'th video at a cap of ' + cap);
  const named = (String(full.refused[0]).match(/\d+/g) || []).map(Number);
  assert.ok(named.includes(cap), 'the refusal names the cap it was given, ' + cap + ': ' + full.refused[0]);
  assert.match(String(full.refused[0]), /watch later is full/i, 'and says Watch later is full: ' + full.refused[0]);

  const room = save(cap - 1, cap);
  assert.equal(room.refused.length, 0, 'one short of ' + cap + ' it saves without complaint: ' + room.refused[0]);
  assert.equal(room.saved, cap, 'and the saved list is then ' + room.saved + ', not ' + cap);
}

const typed = [...html.matchAll(/T\(\s*"([^"]*)"\s*\)|T\(\s*'([^']*)'\s*\)/g)]
  .map((m) => (m[1] !== undefined ? m[1] : m[2]))
  .filter((txt) => /watch later (?:is full|stops at)/i.test(txt) && /\d/.test(txt));
assert.equal(typed.length, 0, 'a Watch later sentence types the number instead of reading it: ' + JSON.stringify(typed.slice(0, 4)));

const hard = [...html.matchAll(/lib\.later\.length\s*>=\s*(\d+)/g)].filter((m) => Number(m[1]) >= 20);
assert.equal(hard.length, 0, 'a Watch later cap comparison types the number: ' + JSON.stringify(hard.slice(0, 4).map((m) => m[0])));

console.log('PASS Watch later cap is one number (' + CAP + '), the chip refuses at the cap it is given, and no '
  + 'Watch later sentence types it');
