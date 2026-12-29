// Round 10020 (worker 11): a clear-all says how many it cleared only when the store actually cleared them.
//
// "Forget every channel speed" and "Forget every channel quality" build the count from the keys they held BEFORE the
// save: var keys = Object.keys(chSpeed); ... chSpeed = {}; chSpeedSave(); toastUndo("Forgot {n} ...", keys.length). A
// refused write makes vpMergeSave467 return what the device still holds, so the entries come back and the sentence
// counts channels that are still there. Rounds 9334-9336 asked that question one channel at a time; the clear-all is
// the same question with every channel riding on it.
//
// This drives the app's own store, save and clear handler for both chips, with a device that refuses the write.
//
// Mutation check: remove the Object.keys(...).length check and both count assertions go red, with the count printed
// over a store that still holds both channels.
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
    name: 'speed', store: 'chSpeed', key: 'vp-chanspeed.v1', seed: { 'Chan A': 1.5, 'Chan B': 2 },
    decl: slice('var CHSPD_KEY = "vp-chanspeed.v1"', 'return null; }'),
    clear: slice('function chSpeedClearPaint()', 'T("Channel speeds restored."));\n  });'),
    count: /Forgot 2 channel speeds\./
  },
  {
    name: 'quality', store: 'chQual', key: 'vp-chanqual.v1', seed: { 'Chan A': 'hd720', 'Chan B': 'hd1080' },
    decl: slice('var CHQ_KEY = "vp-chanqual.v1"', 'return null; }'),
    clear: slice('function chQualClearPaint()', 'T("Channel qualities restored."));\n  });'),
    count: /Forgot 2 channel qualities\./
  }
];

for (const c of cases) {
  const toasts = [];
  let warned = 0;
  const listeners = {};
  const btn = {
    textContent: '', hidden: false, title: '',
    setAttribute() {}, classList: { toggle() {} },
    addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); }
  };
  const stored = { [c.key]: JSON.stringify(c.seed) };
  const ctx = vm.createContext({
    TR_MSG: {},
    prefs: {}, curId: 'v1', vmem: {},
    QUALITIES: [{ value: 'hd720', label: '720p' }, { value: 'hd1080', label: '1080p' }],
    vpSnap467: (o) => JSON.stringify(o),
    vpReadObj467: (k) => {
      try { const v = JSON.parse(stored[k] || 'null'); return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {}; }
      catch (e) { return {}; }
    },
    mergeCorruptSaid9403: {},
    // the device refuses every write, the way a full or blocked store does
    localStorage: { getItem: (k) => (k in stored ? stored[k] : null), setItem: () => { throw new Error('QuotaExceededError'); } },
    window: { addEventListener() {}, __relang: [], vpStorageWarning276() { warned++; } },
    document: { addEventListener() {} },
    infoChannel: null,
    toast(m) { toasts.push(m); },
    toastFail9064(m) { toasts.push(m); },
    toastUndo(m, undo, back) { toasts.push(m); },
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
  assert.equal(Object.keys(ctx[c.store]).length, 2, c.name + ': the store starts with two channels');

  listeners.click.forEach((fn) => fn());

  assert.equal(Object.keys(ctx[c.store]).length, 2,
    c.name + ': the refused clear left the store as it was: ' + Object.keys(ctx[c.store]).join(','));
  assert.ok(!toasts.some((t) => c.count.test(t)),
    c.name + ': no count is claimed over a clear the store refused: ' + JSON.stringify(toasts));
  assert.ok(warned > 0, c.name + ': and the storage warning speaks instead');
}
console.log('PASS a refused clear-all claims no count, for speeds and for qualities');
