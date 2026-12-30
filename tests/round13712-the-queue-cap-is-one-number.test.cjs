// GUARD-BUDGET: 25 s - one vm run of the feed's refusal per cap, three caps, about a second.
//
// Round 13712 (w3-storage): the playback queue's cap was a number typed in the comparisons and again in every sentence that
// refuses at it - the manual add's left-out note, a row's + Queue chip, the drop path, the feed's own refusal. Round 13627
// swept those sentences against the cap the feed enforces, which held them all to fifty but could not see the fault: the cap
// itself was a number typed in sixty-odd places, so the day it moves the page keeps saying fifty while it refuses elsewhere.
//
// The cap is one constant now. This guard proves it is read rather than remembered: it runs the feed's refusal with three
// different caps and reads the number the sentence says back. A sentence that goes back to typing its number, or a comparison
// that goes back to typing it, is red here without anyone having to remember where the copies are.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

// One declaration, so there is one number to move.
const declared = [...html.matchAll(/var QUEUE_CAP\s*=\s*(\d+);/g)].map((m) => Number(m[1]));

// Round 13825 (w3-storage): a declaration found as text is not a declaration the page runs. Round 13820 found four caps declared
// inside the bundle's leading block comment, and every guard that was watching them was green because it found the line with a
// regex. This runs the page from the opening comment up to the end of this declaration and reads the name back: a line inside
// the comment leaves it undefined, and an unterminated comment does not even parse.
{
  const vm = require('node:vm');
  const open = html.indexOf('/* Round 13742');
  assert.ok(open >= 0, 'the bundle still opens with the comment this check is about');
  const at = html.indexOf('var QUEUE_CAP = ');
  assert.ok(at > open, 'QUEUE_CAP is declared in the page: ' + at);
  const end = html.indexOf(';', at) + 1;
  const ctx = vm.createContext({ window: {} });
  vm.runInContext(html.slice(open, end), ctx);
  assert.equal(typeof ctx.QUEUE_CAP, 'number', 'QUEUE_CAP is a number once the page runs: ' + typeof ctx.QUEUE_CAP);
  assert.equal(ctx.QUEUE_CAP, declared[0], 'QUEUE_CAP is the shipped number once the page runs: ' + ctx.QUEUE_CAP);
}
assert.equal(declared.length, 1, 'the playback queue cap is declared once, not ' + declared.length + ' times');
const CAP = declared[0];
assert.ok(CAP > 0, 'and it is a number: ' + CAP);

const start = html.indexOf('function qFeedPull()');
assert(start >= 0, 'the up-next feed is in the page');
let i = html.indexOf('{', start), depth = 0, end = -1;
for (; i < html.length; i++) {
  if (html[i] === '{') depth++;
  else if (html[i] === '}') { depth--; if (depth === 0) { end = i + 1; break; } }
}
assert(end > start, 'and its body is closed');
const SRC = html.slice(start, end);

function pull(queueLength, cap) {
  const queue = [];
  for (let n = 0; n < queueLength; n++) queue.push({ id: 'q' + n, title: 'Queued ' + n });
  const refused = [];
  const box = {
    lib: { queue: queue, later: [{ id: 'later1', title: 'Later one' }], favs: [] },
    QUEUE_CAP: cap,
    qFeedPeek: () => 0,
    saveLib: () => true,
    renderLib: () => {},
    toast: () => {},
    T: (s) => s,
    feedCount272: 0,
    feedIds272: {},
    customName480: () => '',
    // Round 13851 (worker 5): the lifted qFeedPull also reads the playlist feed and the channel feed for its two synthetic
    // feed indexes (fi >= 200000 and fi >= 300000). This guard drives neither, so they were never called and never missed -
    // but a sandbox has to answer every name its body calls, or the next change that routes a case through one of them
    // fails as a ReferenceError and reads as the app being broken. Round 12896's survey is what caught it, on main.
    plFeedPl311: () => null,
    qChanFeedCand320: () => null,
    feedPullRollback11004: () => false,
    window: { toastFail9064: (t) => refused.push(t) },
    curId: 'cur',
    chanMap: {},
  };
  const got = vm.runInNewContext('(' + SRC + ')()', box);
  return { got, refused };
}

// The sentence follows the cap it was given, not the cap this page happens to ship with.
for (const cap of [3, 7, CAP]) {
  let at = -1, refusal = '';
  for (let n = 0; n <= cap + 3; n++) {
    const r = pull(n, cap);
    if (r.got === false && r.refused.length) { at = n; refusal = String(r.refused[0]); break; }
  }
  assert.equal(at, cap, 'a queue of ' + cap + ' refuses the pull at ' + at);
  assert.ok(pull(cap - 1, cap).got === true, 'and one row short of ' + cap + ' it still pulls');
  const named = (refusal.match(/\d+/g) || []).map(Number);
  assert.ok(named.includes(cap), 'the refusal names the cap it was given, ' + cap + ': ' + refusal);
  assert.match(refusal, /queue is full/i, 'and says the queue is full: ' + refusal);
}

// No queue-full sentence types its number. A sentence built by joining the constant onto its own text is no longer a
// single string literal inside T(), which is exactly what this looks for: the typed copies were all one literal, and the
// Hindi and Gujarati rows that keep the old English key are not T() calls, so they are not this rule's business.
const typed = [...html.matchAll(/T\(\s*"([^"]*)"\s*\)|T\(\s*'([^']*)'\s*\)/g)]
  .map((m) => (m[1] !== undefined ? m[1] : m[2]))
  .filter((txt) => /queue (?:is full|holds)/i.test(txt) && /\d/.test(txt));
assert.equal(typed.length, 0, 'a queue-full sentence types the number instead of reading it: '
  + JSON.stringify(typed.slice(0, 4)));

// The one sentence in this family that is not translated is built the same way, so it is checked by name.
assert.match(html, /"The queue is full at " \+ QUEUE_CAP \+ " links\./, 'the collection append reads the cap too');
// Round 14096: the download card's queue has its own cap, and its sentences read that cap rather than typing 20.
assert.match(html, /DL_CAP\s*=\s*(\d+)/, 'the download card declares its own cap');
{
  const dl = Number((html.match(/DL_CAP\s*=\s*(\d+)/) || [])[1]);
  assert.ok(dl > 1, 'and it is a number: ' + dl);
  const reads = html.split('The queue is full ({n} items)').length - 1;
  assert.ok(reads >= 2, 'the download card reads its cap in both of its sentences, found ' + reads);
  assert.equal([...html.matchAll(/The queue is full \(20 items\)/g)].length, 0, 'and no sentence still types 20');
}

// A threshold above one is the cap; "> 0" and "> 1" are how the page asks whether the queue has anything in it.
const hard = [...html.matchAll(/lib\.queue\.length\s*[<>]=?\s*(\d+)/g)]
  .filter((m) => Number(m[1]) > 1);
assert.equal(hard.length, 0, 'a queue cap comparison types the number: ' + JSON.stringify(hard.slice(0, 4).map((m) => m[0])));

console.log('PASS the playback queue cap is one number (' + CAP + '), the feed refuses at the cap it is given, and no '
  + 'queue-full sentence types it');
