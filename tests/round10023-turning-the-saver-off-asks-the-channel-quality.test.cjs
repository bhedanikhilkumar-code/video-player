// Round 10023 (worker 11): turning the data saver off asks the channel quality again, for the video playing now.
//
// Round 10022 made the saver check come before the video is marked applied, so a later call can apply the channel's
// quality. This is the call that never came: the data-saver toggle marks the video as 480p when it goes on, and when it
// goes off the handler only re-renders and says "Data saver off". The channel's quality waited for the next video while
// the chip showed it over 480p on the screen.
//
// The promise being kept is the chip's own: "Remember a quality for this channel and it applies by itself when one of its
// videos plays. Data saver still wins while it is on."
//
// Mutation check: remove the else-branch and the last assertion goes red - the toggle says "Data saver off" and nothing
// asks the channel quality.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

const a = html.indexOf('if (saverData) {');
const b = html.indexOf('  if (saverBatt) {', a);
assert.ok(a > 0 && b > a, 'the data-saver toggle block is where this test expects it');
const block = html.slice(a, b);

const toasts = [];
const asked = [];
let listeners = {};
const saverData = {
  checked: true,
  addEventListener(ev, fn) { listeners[ev] = fn; }
};
const ctx = vm.createContext({
  TR_MSG: {},
  prefs: { dataSaver: true },
  curId: 'vid1', iframe: {}, ready: true, dsAppliedFor: null,
  saverData,
  qualityChips: null,
  chQualAppliedId: 'vid1',
  send() {}, markActive() {}, savePrefs() {}, saverRerender() {},
  chQualApply(id) { asked.push(id); },
  toast(m) { toasts.push(m); },
  T: (x) => x,
  document: { addEventListener() {} },
  window: { addEventListener() {} }
});
vm.runInContext(block, ctx);
assert.equal(typeof listeners.change, 'function', 'the saver toggle registered its change handler');

// The person turns the saver off during the video.
saverData.checked = false;
listeners.change();

assert.deepEqual(asked, ['vid1'], 'the channel quality is asked again for the video playing now: ' + JSON.stringify(asked));
assert.equal(ctx.chQualAppliedId, null, 'and the video is no longer marked as already applied');
assert.ok(toasts.some((t) => /Data saver off/.test(t)), 'the toggle still says what it did: ' + JSON.stringify(toasts));

// Turning it on must not ask: the saver wins while it is on.
asked.length = 0;
saverData.checked = true;
listeners.change();
assert.deepEqual(asked, [], 'turning the saver on asks nothing: ' + JSON.stringify(asked));

console.log('PASS turning the data saver off asks the channel quality again for the current video');
