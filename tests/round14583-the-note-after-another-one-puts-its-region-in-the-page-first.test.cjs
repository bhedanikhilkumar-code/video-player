// Round 14583 (w2): the note after another one has gone is announced, because its region is in the page before its words are.
const path = require('path');
const assert = require('assert');
const pageSource = require('./page-source.cjs');

const root = path.resolve(__dirname, '..');
const named = pageSource.namedScripts(root).filter((n) => /^app-1\.[0-9a-f]{10}\.js$/.test(n));
assert.ok(named.length > 0, 'the page names no app-1 bundle');
const src = pageSource(root);

function sliceFunction(name) {
  const start = src.lastIndexOf('function ' + name + '(');
  assert.ok(start >= 0, 'no ' + name + ' in the assembled page');
  const i = src.indexOf('{', start);
  let depth = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === '{') depth++;
    else if (src[j] === '}') { depth--; if (depth === 0) return src.slice(start, j + 1); }
  }
  assert.fail('could not delimit ' + name);
}

const paintSource = sliceFunction('toastPaint9263');
const hideSource = sliceFunction('hideToast3449');

function makeRun() {
  const writes = [];
  let el = null;
  const span = {
    nodeType: 1, className: 'vp-toast-text3391', children: [], style: {}, dataset: {}, parentNode: null, _text: '',
    get textContent() { return this._text; },
    set textContent(v) {
      this._text = String(v);
      // what a reader can announce is a change to a region that is in the page when the change happens
      writes.push({ text: this._text, attached: this.parentNode === el });
    },
    setAttribute() {}, getAttribute() { return null; }, removeAttribute() {},
    addEventListener() {}, appendChild(c) { this.children.push(c); return c; },
    querySelector() { return null; }, querySelectorAll() { return []; },
  };
  el = {
    nodeType: 1, id: 'vpToast', children: [span], style: { setProperty() {} }, dataset: {},
    classList: { add() {}, remove() {}, contains() { return false; }, toggle() {} },
    _undo: null, _ms3492: 2200, offsetWidth: 0,
    get textContent() { return this.children.map((c) => c.textContent || '').join(''); },
    set textContent(v) { this.children.forEach((c) => { c.parentNode = null; }); this.children = []; },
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
    toastHasUndo9263: false, paintedAt9263: 0, toastQueue9263: [],
    Array, String, Object, Math, JSON, Number, Boolean, RegExp, Date,
    T: (x) => x, setTimeout: (fn) => { timers.push(fn); return timers.length; }, clearTimeout() {},
    performance: { now: () => 0 },
    document: { activeElement: null, getElementById: () => el, body: el, head: el },
    window: { visualViewport: null, innerHeight: 800, __vpKbFit7541: () => {}, __vpSubCapVar9226: () => {} },
    placeToast3391: () => {}, fitNote3392: () => {}, toastBuild: () => el, noteKey8743: () => '', toastNext9263: () => {},
  };
  const scope = new Proxy(stubs, {
    has: () => true,
    get: (t, k) => (k in t ? t[k] : (typeof k === 'string' ? () => undefined : undefined)),
    set: (t, k, v) => { t[k] = v; return true; },
  });
  const paint = new Function('__s', 'with (__s) { ' + paintSource + '\nreturn toastPaint9263; }')(scope);
  const hide = new Function('__s', 'with (__s) { ' + hideSource + '\nreturn hideToast3449; }')(scope);
  return { paint, hide, writes, span, timers, flush: () => { const q = timers.splice(0); q.forEach((fn) => fn()); } };
}

// a note raised on a page where the note has never been built yet: the region is already in the note
const a = makeRun();
a.paint('Saved to your library', 2200, false, '');
assert.ok(a.writes.length > 0, 'the first note writes its sentence');
assert.ok(a.writes.every((w) => w.attached),
  'a note raised on a fresh page writes its words into a region that is in the note, got ' + JSON.stringify(a.writes));

// the note goes, and it takes its region out of the page with it (round 13707 empties the note)
const b = makeRun();
b.paint('Saved to your library', 2200, false, '');
b.hide();
assert.strictEqual(b.span.parentNode, null,
  'the case is only real if the note that went took its message region out of the page with it, so the next note has to put it back');

const before = b.writes.length;
b.paint('Added to the queue', 2200, false, '');
const after = b.writes.slice(before);
const spoken = after.filter((w) => w.text !== '');
assert.ok(spoken.length > 0, 'the note that follows writes its sentence, got ' + JSON.stringify(after));
assert.ok(spoken.every((w) => w.attached),
  'the note after another one has gone writes its words into a region that is not in the page yet, and a live region that arrives with its words is announced by nothing: ' + JSON.stringify(spoken));
assert.strictEqual(b.span.textContent, 'Added to the queue', 'the sentence on the line is the note that followed');

// and a repeated sentence is still said again by the region changing (round 14528), not by an invisible character
const c = makeRun();
c.paint('Queue sorted', 2200, false, '');
const n = c.writes.length;
c.paint('Queue sorted', 2200, false, '');
const rep = c.writes.slice(n);
c.flush();
assert.ok(rep.some((w) => w.text === ''),
  'a repeated sentence still clears the region first, got ' + JSON.stringify(rep));
assert.deepStrictEqual(rep.filter((w) => w.text !== '').map((w) => w.text), ['Queue sorted'],
  'and is written as itself, got ' + JSON.stringify(rep));
for (const w of c.writes) {
  assert.ok(w.text.indexOf('\u200b') < 0, 'no invisible character may make a sentence differ from itself: ' + JSON.stringify(w.text));
}
console.log('ok - the note after another one has gone puts its region in the page before its words (' + named[0] + ')');
