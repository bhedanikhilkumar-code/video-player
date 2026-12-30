// Round 14593 (w2): a note that comes off the queue keeps its close button, so the focus on it survives.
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
const nextSource = sliceFunction('toastNext9263');

function makeRun() {
  const writes = [];
  const timers = [];
  const queue = [];
  const doc = { activeElement: null };
  const node = (tag) => ({
    nodeType: 1, id: tag, children: [], style: { setProperty() {} }, dataset: {}, parentNode: null,
    classList: { add() {}, remove() {}, contains() { return false; }, toggle() {} },
    setAttribute() {}, getAttribute() { return null; }, removeAttribute() {}, addEventListener() {},
    appendChild(c) { if (this.children.indexOf(c) < 0) this.children.push(c); c.parentNode = this; return c; },
    removeChild(c) {
      this.children = this.children.filter((x) => x !== c);
      c.parentNode = null;
      // the browser moves focus to the body when the element holding it leaves the page
      if (doc.activeElement === c) doc.activeElement = null;
      return c;
    },
    contains(n) { return n === this || this.children.indexOf(n) >= 0; },
    querySelector() { return null; }, querySelectorAll() { return []; }, getAnimations() { return []; }, matches() { return false; },
    offsetWidth: 0, isConnected: true, offsetParent: {}, focus() { doc.activeElement = this; }, blur() { doc.activeElement = null; },
    get textContent() { return this._text || ''; },
    set textContent(v) { this._text = String(v); writes.push(String(v)); },
  });
  const el = node('vpToast');
  const span = node('span');
  span.className = 'vp-toast-text3391';
  el.appendChild(span);
  const close = node('vpToastClose');
  const back = node('pageButton');
  el.parentNode = { id: 'body', scrollTop: 0, appendChild() {}, removeChild() {}, contains() { return true; } };
  const stubs = {
    toastEl: el, toastMsgEl: span, text3391: span, toastTimer: 0, toastClose: close,
    toastKind9263: '', toastMsg9263: '', toastSkipped9263: 0, toastHasUndo9263: false, paintedAt9263: 0,
    get toastQueue9263() { return queue; },
    Array, String, Object, Math, JSON, Number, Boolean, RegExp, Date,
    T: (x) => x, setTimeout: (fn) => { timers.push(fn); return timers.length; }, clearTimeout() {},
    performance: { now: () => 0 },
    document: {
      get activeElement() { return doc.activeElement; }, set activeElement(v) { doc.activeElement = v; },
      getElementById: () => el, body: el, head: el,
    },
    window: { visualViewport: null, innerHeight: 800, __vpKbFit7541() {}, __vpSubCapVar9226() {} },
    placeToast3391() {}, fitNote3392() {}, toastBuild: () => el, noteKey8743: () => '',
  };
  const scope = new Proxy(stubs, {
    has: () => true,
    get: (t, k) => (k in t ? t[k] : (typeof k === 'string' ? () => undefined : undefined)),
    set: (t, k, v) => { t[k] = v; return true; },
  });
  const wrap = (s, name) => new Function('__s', 'with (__s) { ' + s + '\nreturn ' + name + '; }')(scope);
  const paint = wrap(paintSource, 'toastPaint9263');
  const hide = wrap(hideSource, 'hideToast3449');
  const next = wrap(nextSource, 'toastNext9263');
  stubs.toastPaint9263 = paint;
  stubs.toastNext9263 = next;
  return { paint, hide, el, span, close, back, doc, queue, writes, timers, flush: () => { const q = timers.splice(0); q.forEach((fn) => fn()); } };
}

// a note is up and its close button has the focus when the next note comes off the queue
const a = makeRun();
a.paint('Saved to your library', 2200, false, '');
a.close.focus();
assert.strictEqual(a.doc.activeElement, a.close, 'the case needs the focus on the note close button before the queue moves');
a.queue.push({ msg: 'Added to the queue', ms: 2200, keep: false, kind: '' });
a.hide();
assert.strictEqual(a.span.textContent, 'Added to the queue',
  'the case is only real if the queued note took the stage, got ' + JSON.stringify(a.span.textContent));
assert.strictEqual(a.doc.activeElement, a.close,
  'a note that came off the queue took the close button out of the page and put it back, and focus falls to the body when the element holding it leaves: the keyboard user was on ' +
  'the close button of a note that is still on screen and now has nothing');

// and a chip still does not outlive its note (round 9283): a new note drops the chip the old one carried
const b = makeRun();
const chip = { nodeType: 1, className: 'vp-undo', parentNode: null, _displaced: null };
b.el.appendChild(chip);
b.paint('Added to the queue', 2200, false, '');
assert.ok(b.el.children.indexOf(chip) < 0, 'a chip from the note before is not carried onto the note that follows');
assert.ok(b.el.children.indexOf(b.close) >= 0, 'the note keeps its close button');
console.log('ok - a note that comes off the queue keeps its close button and the focus on it (' + named[0] + ')');
