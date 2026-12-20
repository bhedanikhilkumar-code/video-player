// Round 10028 (worker 11): clearing one saved channel does not say "Forgot 1 channel speeds.".
//
// "Forget every channel speed" and "Forget every channel quality" count what they cleared from the keys they held, so a
// person with a single saved channel reads "Forgot 1 channel speeds." - a plural noun over one thing. The card already has
// the row that says it right for one channel ("Channel speed forgotten for {c}."), so a clear of one should use it and a
// clear of several keeps the count.
//
// This drives both clear-all handlers with exactly one saved channel, and then the speed one with two, so the count row is
// shown to still be the right sentence for several.
//
// Mutation check: put the count row back for n === 1 and the first assertion goes red with "Forgot 1 channel speeds.".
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
    name: 'speed', store: 'chSpeed', key: 'vp-chanspeed.v1',
    decl: slice('var CHSPD_KEY = "vp-chanspeed.v1"', 'return null; }'),
    clear: slice('function chSpeedClearPaint()', 'T("Channel speeds restored."));\n  });'),
    one: /^Channel speed forgotten for Chan A\.$/, several: /^Forgot 2 channel speeds\.$/
  },
  {
    name: 'quality', store: 'chQual', key: 'vp-chanqual.v1',
    decl: slice('var CHQ_KEY = "vp-chanqual.v1"', 'return null; }'),
    clear: slice('function chQualClearPaint()', 'T("Channel qualities restored."));\n  });'),
    one: /^Channel quality forgotten for Chan A\.$/, several: /^Forgot 2 channel qualities\.$/
  }
];

function run(c, seed) {
  const toasts = [];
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
    window: { addEventListener() {}, __relang: [], vpStorageWarning276() {} },
    document: { addEventListener() {} },
    infoChannel: null,
    toast(m) { toasts.push(m); },
    toastFail9064(m) { toasts.push(m); },
    toastUndo(m) { toasts.push(m); },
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
  return toasts;
}

for (const c of cases) {
  const one = run(c, { 'Chan A': c.name === 'speed' ? 1.5 : 'hd720' });
  assert.ok(one.some((t) => c.one.test(t)),
    c.name + ': one saved channel is named, not counted: ' + JSON.stringify(one));
  assert.ok(!one.some((t) => /^Forgot 1 /.test(t)),
    c.name + ': and nothing says "Forgot 1 ...": ' + JSON.stringify(one));
}

const two = run(cases[0], { 'Chan A': 1.5, 'Chan B': 2 });
assert.ok(two.some((t) => cases[0].several.test(t)),
  'two saved channels still use the count: ' + JSON.stringify(two));

console.log('PASS a clear of one saved channel names it, and a clear of several counts them');
