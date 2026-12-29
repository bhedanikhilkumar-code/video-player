// Round 10021 (worker 11): an undo that restored nothing must not say "Channel speeds restored.".
//
// The clear-all Undo puts the whole set back and then says the set is back. Round 8851 built the gate for exactly this
// - attachUndo9075 prints the done message only when the write was not refused - but the flag it reads belongs to the
// library, and the channel stores never set it. So a refused restore leaves the channels gone and the app announces
// "Channel speeds restored." / "Channel qualities restored." over the hole.
//
// This drives the app's own store, save and clear-all handlers for both chips: the device accepts the clear, then
// refuses the restore, and the test asks whether the app told the toast gate to withhold its claim.
//
// Mutation check: remove the back10021 check and both assertions go red - the undo restores nothing and the gate is
// never told, so the sentence prints.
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
    clear: slice('function chSpeedClearPaint()', 'T("Channel speeds restored."));\n  });')
  },
  {
    name: 'quality', store: 'chQual', key: 'vp-chanqual.v1', seed: { 'Chan A': 'hd720', 'Chan B': 'hd1080' },
    decl: slice('var CHQ_KEY = "vp-chanqual.v1"', 'return null; }'),
    clear: slice('function chQualClearPaint()', 'T("Channel qualities restored."));\n  });')
  }
];

for (const c of cases) {
  const toasts = [];
  let warned = 0;
  let refusedFlag = null;
  let undoFn = null;
  const listeners = {};
  const btn = {
    textContent: '', hidden: false, title: '',
    setAttribute() {}, classList: { toggle() {} },
    addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); }
  };
  const stored = { [c.key]: JSON.stringify(c.seed) };
  let refuseWrites = false;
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
    localStorage: {
      getItem: (k) => (k in stored ? stored[k] : null),
      setItem: (k, v) => { if (refuseWrites) throw new Error('QuotaExceededError'); stored[k] = v; }
    },
    window: {
      addEventListener() {}, __relang: [],
      vpStorageWarning276() { warned++; },
      __vpUndoWriteRefused8851(v) { refusedFlag = v; }
    },
    document: { addEventListener() {} },
    infoChannel: null,
    toast(m) { toasts.push(m); },
    toastFail9064(m) { toasts.push(m); },
    toastUndo(m, undo) { undoFn = undo; toasts.push(m); },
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

  // the clear lands, the Undo is offered
  listeners.click.forEach((fn) => fn());
  assert.equal(Object.keys(ctx[c.store]).length, 0, c.name + ': the clear landed');
  assert.equal(typeof undoFn, 'function', c.name + ': the Undo carries a restore');

  // now the device refuses every write, and the person taps Undo
  refuseWrites = true;
  refusedFlag = null;
  warned = 0;
  toasts.length = 0;
  undoFn();

  assert.equal(Object.keys(ctx[c.store]).length, 0,
    c.name + ': the refused restore put nothing back: ' + Object.keys(ctx[c.store]).join(','));
  assert.equal(refusedFlag, true,
    c.name + ': the toast gate is told the restore was refused, so "restored" is withheld');
  assert.ok(warned > 0, c.name + ': and the storage warning speaks');
}
console.log('PASS an undo that restored nothing does not claim the channels are back');
