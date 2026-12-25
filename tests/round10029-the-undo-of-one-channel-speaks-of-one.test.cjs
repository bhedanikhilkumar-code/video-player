// Round 10029 (worker 11): the Undo after clearing one saved channel says "Channel speed restored.".
//
// Round 10028 stopped the clear message saying "Forgot 1 channel speeds." for a single saved channel. The Undo offer that
// follows is a second sentence about the same single channel, and its done message was still the plural "Channel speeds
// restored." - so the clear named one channel and the restore counted several.
//
// This drives both clear-all handlers with exactly one saved channel, takes the Undo they offer, and reads the message the
// undo passes back as its done text; then does the same with two channels to show the plural is still right there.
//
// Mutation check: put the plural back unconditionally and the first assertion goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

const ms = html.indexOf('function vpMergeSave467(');
assert.ok(ms > 0, 'vpMergeSave467 is where this test expects it');
let depth = 0, j = html.indexOf('{', ms);
for (; j < html.length; j++) { if (html[j] === '{') depth++; else if (html[j] === '}') { depth--; if (!depth) break; } }
const mergeSrc = html.slice(ms, j + 1);

function slice(from, to) {
  const a = html.indexOf(from);
  assert.ok(a > 0, 'slice start not found: ' + from.slice(0, 40));
  const b = html.indexOf(to, a);
  assert.ok(b > a, 'slice end not found after ' + from.slice(0, 40));
  return html.slice(a, b + to.length);
}

const cases = [
  {
    name: 'speed', store: 'chSpeed', key: 'vp-chanspeed.v1', value: 1.5,
    decl: slice('var CHSPD_KEY = "vp-chanspeed.v1"', 'return null; }'),
    clear: slice('function chSpeedClearPaint()', 'T("Channel speeds restored."));\n  });'),
    one: 'Channel speed restored.', several: 'Channel speeds restored.'
  },
  {
    name: 'quality', store: 'chQual', key: 'vp-chanqual.v1', value: 'hd720',
    decl: slice('var CHQ_KEY = "vp-chanqual.v1"', 'return null; }'),
    clear: slice('function chQualClearPaint()', 'T("Channel qualities restored."));\n  });'),
    one: 'Channel quality restored.', several: 'Channel qualities restored.'
  }
];

function run(c, seed) {
  const toasts = [];
  let undoFn = null, doneMsg = null;
  const listeners = {};
  const btn = {
    textContent: '', hidden: false, title: '',
    setAttribute() {}, classList: { toggle() {} },
    addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); }
  };
  const stored = { [c.key]: JSON.stringify(seed) };
  const ctx = vm.createContext({
    TR_MSG: {},
    prefs: {}, curId: 'v1', vmem: {},
    QUALITIES: [{ value: 'hd720', label: '720p' }, { value: 'hd1080', label: '1080p' }],
    vpSnap467: (o) => { const r = {}; Object.keys(o).forEach((k) => { r[k] = JSON.stringify(o[k]); }); return r; },
    vpReadObj467: (k) => {
      try { const v = JSON.parse(stored[k] || 'null'); return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {}; }
      catch (e) { return {}; }
    },
    mergeCorruptSaid9403: {},
    localStorage: { getItem: (k) => (k in stored ? stored[k] : null), setItem: (k, v) => { stored[k] = v; } },
    window: { addEventListener() {}, __relang: [], vpStorageWarning276() {}, __vpUndoWriteRefused8851() {} },
    document: { addEventListener() {} },
    infoChannel: null,
    toast(m) { toasts.push(m); },
    toastFail9064(m) { toasts.push(m); },
    toastUndo(m, undo, done) { toasts.push(m); undoFn = undo; doneMsg = done; },
    T: (x) => x,
    $: () => btn,
    setTimeout: (f) => f(),
    chanCur: () => ({ n: 'Chan A', u: '' }),
    MutationObserver: function () { this.observe = () => {}; }
  });
// Round 12896 (worker 5, vm sandboxes): the lifted source calls storageWarn, and this sandbox never listed it - a name the
// app defines, missing from a hand-written list, is the shape that made round 11009 red. The stub answers and does
// nothing, which is what these guards need from it; scripts/vm-context-survey.py is what keeps the list honest.
Object.assign(ctx, { storageWarn: function () {} });
  ctx[c.store + 'ClearBtn'] = btn;
  ctx[c.store + 'Render'] = () => {};
  ctx[c.store + 'Btn'] = null;
  ctx[c.store + 'Hint'] = null;
  vm.runInContext(mergeSrc, ctx);
  vm.runInContext(c.decl, ctx);
  vm.runInContext(c.clear, ctx);
  assert.ok(listeners.click && listeners.click.length, c.name + ': the clear-all chip registered its handler');
  listeners.click.forEach((fn) => fn());
  assert.equal(Object.keys(ctx[c.store]).length, 0, c.name + ': the clear landed');
  assert.equal(typeof undoFn, 'function', c.name + ': the clear offers an Undo');
  return { done: doneMsg, undo: undoFn, ctx };
}

for (const c of cases) {
  const one = run(c, { 'Chan A': c.value });
  assert.equal(one.done, c.one,
    c.name + ': the Undo of a clear of one channel speaks of one channel, got ' + JSON.stringify(one.done));
}

const two = run(cases[0], { 'Chan A': 1.5, 'Chan B': 2 });
assert.equal(two.done, cases[0].several,
  'two channels still restore in the plural, got ' + JSON.stringify(two.done));

console.log('PASS the Undo of a clear of one saved channel speaks of one channel');
