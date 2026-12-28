// Round 10025 (worker 11): "More from this channel" says what did not fit in the queue.
//
// The chip's button counts every unwatched video from the channel - "More from this channel (60)" - and the tap adds
// them until the queue's 50-video limit and then says only "50 videos added to the queue". Both halves are true and the
// person is still left thinking the button's number is what they got. Round 9414 already wrote the sentence for the
// shortfall (queueLeftOut9414), and nothing in this path used it.
//
// Mutation check: drop the left9425 clause and the third assertion goes red - 50 added, 10 gone, nothing said.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

const anchor = 'var btn = $("infoChanMoreBtn")';
const at = html.indexOf(anchor);
assert.ok(at > 0, 'the More-from-this-channel block is where this test expects it');
const start = html.lastIndexOf('(function () {', at);
assert.ok(start > 0, 'the block has a start');
const endMark = '(window.__relang = window.__relang || []).push(paint);\n    paint();\n  })();';
const stop = html.indexOf(endMark, at);
assert.ok(stop > at, 'the block has an end');
const block = html.slice(start, stop + endMark.length);
const lo = html.indexOf('function queueLeftOut9414(n)');
assert.ok(lo > 0, 'the row round 9414 wrote is where this test expects it');
const leftOut = html.slice(lo, html.indexOf('}', lo) + 1);

const toasts = [];
const listeners = {};
const btn = {
  hidden: true, textContent: '',
  setAttribute() {}, classList: { toggle() {} },
  addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); }
};
const favs = [];
for (let i = 0; i < 60; i++) favs.push({ id: 'vid' + i, title: 'Video ' + i });
const chanMap = { seed: 'Chan X' };
favs.forEach((x) => { chanMap[x.id] = 'Chan X'; });

const ctx = vm.createContext({
  // Round 14117: the feed and the shuffle read the page's own cap, so the sandbox gets the number it declares.
  QUEUE_CAP: Number((html.match(/var QUEUE_CAP\s*=\s*(\d+);/) || [])[1]),
  TR_MSG: {},
  curId: 'seed', qPos: 0,
  lib: { queue: [], favs, later: [], hist: [] },
  chanMap,
  chanMapLearn() {},
  findIn: (arr, id) => (arr || []).findIndex((x) => x && x.id === id),
  titleFor: (id) => id,
  saveLib: () => true,
  renderLib: () => {},
  toast: (m) => toasts.push(m),
  toastFail9064: (m) => toasts.push(m),
  toastUndo: (m) => toasts.push(m),
  T: (x) => x,
  $: (id) => (id === 'infoChanMoreBtn' ? btn : null),
  setTimeout: (f) => f(),
  document: { addEventListener() {} },
  window: { addEventListener() {} }
});
vm.runInContext(leftOut + '\n' + block, ctx);
assert.ok(listeners.click && listeners.click.length, 'the chip registered its click handler');
assert.equal(btn.hidden, false, 'the chip is offered: it counts 60 unwatched');
assert.ok(/60/.test(btn.textContent), 'and the button shows the whole count: ' + btn.textContent);

toasts.length = 0;
listeners.click.forEach((fn) => fn());

assert.equal(ctx.lib.queue.length, 50, 'the queue takes 50: ' + ctx.lib.queue.length);
assert.ok(toasts.some((t) => /50 videos added to the queue/.test(t)), 'and says what was added: ' + JSON.stringify(toasts));
assert.ok(toasts.some((t) => /10 left out - the queue holds 50 videos\./.test(t)),
  'and says what did not fit, in the row round 9414 already wrote: ' + JSON.stringify(toasts));

console.log('PASS the channel chip says how many videos the queue could not take');
