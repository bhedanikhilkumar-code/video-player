// Round 13843 (w3-storage): the plan card's add-to-queue claimed the add over a write the device refused.
//
// The "Add to queue" chip on Today's plan pushed its rows, called saveLib() and threw the answer away, then wrote "Today's plan
// added to the queue: N" into the card's message line - so a device that refused the write showed the add and lost it at the
// next open. The sibling chip one line above it, "Play today", already reads its own save's result. This guard runs the real
// handler out of the page with a save that refuses and with one that takes.
//
// Mutation check: drop the read and this goes red on the refused case; invert it and it goes red on both.
const assert = require('node:assert/strict');
const vm = require('node:vm');

// The page as a browser assembles it - through the helper, never index.html alone.
const html = require('./page-source.cjs')();

const MARK = "ab('Add to queue',function(){var n=0;its.forEach";
const start = html.indexOf(MARK);
assert.ok(start > 0, 'the plan card\'s add-to-queue chip is where this test expects it');
const tail = "+' '+n;});";
const end = html.indexOf(tail, start);
assert.ok(end > start, 'the chip\'s handler ends where this test expects it');
// The marker ends just after the handler's own `var n = 0;`, so the slice starts from it again.
const body = 'var n=0;its.forEach' + html.slice(start + MARK.length, end + tail.length - '});'.length);

const FAIL = 'Could not save - the browser would not store it. Free some space or allow storage for this site, then try again.';

function runAdd(saveOk) {
  const msg = { textContent: '' };
  const ctx = vm.createContext({
    its: [{ id: 'aaaaaaaaaaa', title: 'one' }, { id: 'bbbbbbbbbbb', title: 'two' }],
    lib: { queue: [] },
    QUEUE_CAP: 50,
    findIn: function (list, id) { for (let i = 0; i < list.length; i++) if (list[i].id === id) return i; return -1; },
    saveLib: function () { return saveOk; },
    renderLib: function () {},
    $: function () { return msg; },
    T: function (s) { return s; },
    toast: function () {}
  });
  vm.runInContext('(function () {' + body + '})()', ctx);
  return { msg: msg.textContent, queue: ctx.lib.queue.length };
}

const took = runAdd(true);
assert.equal(took.msg, "Today's plan added to the queue: 2", 'a write the device took reports the add: ' + took.msg);
assert.equal(took.queue, 2, 'and the rows are queued');

const refused = runAdd(false);
assert.equal(refused.msg, FAIL, 'a refused write says so instead of counting the add: ' + refused.msg);
assert.equal(refused.msg.includes('added to the queue'), false, 'and never claims the add: ' + refused.msg);

console.log('PASS the plan card\'s add-to-queue reads its write and reports a refusal instead of the add');
