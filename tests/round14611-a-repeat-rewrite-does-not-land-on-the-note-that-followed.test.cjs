// Round 14611 (w2): a repeated sentence's delayed rewrite does not land on the note that followed it.
const path = require('path');
const assert = require('assert');
const pageSource = require('./page-source.cjs');

const root = path.resolve(__dirname, '..');
const named = pageSource.namedScripts(root).filter((n) => /^app-1\.[0-9a-f]{10}\.js$/.test(n));
assert.ok(named.length > 0, 'the page names no app-1 bundle');
const src = pageSource(root);
const start = src.lastIndexOf('function toastPaint9263(');
assert.ok(start >= 0, 'no toastPaint9263 in the assembled page');
let i = src.indexOf('{', start), depth = 0, end = -1;
for (let j = i; j < src.length; j++) {
  if (src[j] === '{') depth++;
  else if (src[j] === '}') { depth--; if (depth === 0) { end = j + 1; break; } }
}
assert.ok(end > 0, 'could not delimit toastPaint9263');
const paintSource = src.slice(start, end);

function makeRun() {
  const writes = [];
  const span = {
    nodeType: 1, className: 'vp-toast-text3391', children: [], style: {}, dataset: {}, parentNode: null, _text: '',
    get textContent() { return this._text; },
    set textContent(v) { this._text = String(v); writes.push(this._text); },
    setAttribute() {}, getAttribute() { return null; }, removeAttribute() {},
    addEventListener() {}, appendChild(c) { this.children.push(c); return c; },
    querySelector() { return null; }, querySelectorAll() { return []; },
  };
  const el = {
    nodeType: 1, id: 'vpToast', children: [span], style: { setProperty() {} }, dataset: {},
    classList: { add() {}, remove() {}, contains() { return false; }, toggle() {} },
    _undo: null, _ms3492: 2200, offsetWidth: 0,
    get textContent() { return this.children.map((c) => c.textContent || '').join(''); },
    set textContent(v) { this.children = []; },
    setAttribute() {}, getAttribute() { return null; }, removeAttribute() {},
    addEventListener() {}, appendChild(c) { if (this.children.indexOf(c) < 0) this.children.push(c); c.parentNode = this; return c; },
    removeChild(c) { this.children = this.children.filter((x) => x !== c); c.parentNode = null; return c; },
    contains(n) { return n === this || this.children.indexOf(n) >= 0; },
    querySelector(sel) { return sel === '.vp-toast-text3391' ? span : null; },
    querySelectorAll() { return []; },
    getAnimations() { return []; }, matches() { return false; },
  };
  span.parentNode = el;
  el.parentNode = { id: 'body', scrollTop: 0, appendChild() {}, removeChild() {}, contains() { return true; } };
  const timers = [];
  const stubs = {
    toastEl: el, toastMsgEl: span, text3391: span,
    toastTimer: 0, toastClose: null, toastKind9263: '', toastMsg9263: '', toastSkipped9263: 0,
    toastHasUndo9263: false, paintedAt9263: 0,
    Array, String, Object, Math, JSON, Number, Boolean, RegExp, Date,
    T: (x) => x, setTimeout: (fn) => { timers.push(fn); return timers.length; }, clearTimeout() {},
    performance: { now: () => 0 },
    document: { activeElement: null, createElement: () => span, getElementById: () => el, body: el, head: el },
    window: { visualViewport: null, innerHeight: 800, __vpKbFit7541: () => {}, __vpSubCapVar9226: () => {} },
    placeToast3391: () => {}, fitNote3392: () => {}, toastBuild: () => el, noteKey8743: () => '',
  };
  const scope = new Proxy(stubs, {
    has: () => true,
    get: (t, k) => (k in t ? t[k] : (typeof k === 'string' ? () => undefined : undefined)),
    set: (t, k, v) => { t[k] = v; return true; },
  });
  const paint = new Function('__s', 'with (__s) { ' + paintSource + '\nreturn toastPaint9263; }')(scope);
  return { paint, writes, span, timers, flush: () => { const q = timers.splice(0); q.forEach((fn) => fn()); } };
}

// a repeat still says its own sentence again when nothing else has taken the line (round 14528)
const a = makeRun();
a.paint('Queue sorted', 2200, false, '');
a.paint('Queue sorted', 2200, false, '');
a.flush();
assert.strictEqual(a.span.textContent, 'Queue sorted',
  'a repeat on its own still puts its sentence back, got ' + JSON.stringify(a.span.textContent));

// the case: the repeat is followed in the same task by a different note
const b = makeRun();
b.paint('Queue sorted', 2200, false, '');
b.paint('Queue sorted', 2200, false, '');            // the repeat schedules its rewrite
b.paint('Saved to your library', 2200, false, '');   // another note takes the line before the rewrite runs
const atNewNote = b.writes.length;
b.flush();
assert.strictEqual(b.span.textContent, 'Saved to your library',
  'the note that followed is the one on the line, but the repeat wrote ' + JSON.stringify(b.writes.slice(atNewNote)) +
  ' after it, so the line reads ' + JSON.stringify(b.span.textContent));
assert.deepStrictEqual(b.writes.slice(atNewNote), [],
  'the repeat\'s delayed rewrite lands after a different note has taken the line: ' + JSON.stringify(b.writes.slice(atNewNote)));

// two different notes in a row are unchanged
const c = makeRun();
c.paint('Added to the queue', 2200, false, '');
c.paint('Queue cleared', 2200, false, '');
c.flush();
assert.strictEqual(c.span.textContent, 'Queue cleared', 'the second, different sentence is the one on the line');
console.log('ok - a repeated sentence\'s delayed rewrite does not land on the note that followed it (' + named[0] + ')');
