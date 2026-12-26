// Round 13707 (w2): a note that has gone leaves no text behind.
//
// The note is hidden by opacity and never removed from the page, so after it went its last sentence stayed in the live
// region: anything reading the element - a screen reader, a copy, a check - saw a sentence that was no longer true, and
// the undo chip stayed in the accessibility tree with it.
//
// This guard reads the bundle the page actually loads (index.html names it), takes hideToast out of that same source, and
// runs it against a stub element through the page's own hide path with the queue empty. It asserts on the element's state
// after the dismissal, not on the shape of the source: the undo chip goes with the text because the chip is a child of the
// element and emptying textContent removes its children.
//
// What it does not measure: whether a screen reader actually announces the change. That needs the browser suite; the
// browser-level version of this check is recorded in docs/lane-notes/w2.md and waits for that suite to run in CI.
const path = require('path');
const assert = require('assert');
// Round 9351: the page is read the way a browser assembles it, through the helper, never by reading index.html directly.
const pageSource = require('./page-source.cjs');

const root = path.resolve(__dirname, '..');
const named = pageSource.namedScripts(root).filter((n) => /^app-1\.[0-9a-f]{10}\.js$/.test(n));
assert.ok(named.length > 0, 'the page names no app-1 bundle');
const bundleName = named[0];
const src = pageSource(root);

// The hide path: the function that hides the note. Taken out of the loaded bundle itself, so the code this guard runs is
// the code the page runs, byte for byte.
// The page may inline more than one script that carries the hide path; the last definition is the one the browser runs,
// so that is the one this guard measures.
const start = src.lastIndexOf('function hideToast3449(');
assert.ok(start >= 0, 'no hideToast3449 in ' + bundleName);
let i = src.indexOf('{', start), depth = 0, end = -1;
for (let j = i; j < src.length; j++) {
  if (src[j] === '{') depth++;
  else if (src[j] === '}') { depth--; if (depth === 0) { end = j + 1; break; } }
}
assert.ok(end > 0, 'could not delimit hideToast3449');
const hideSource = src.slice(start, end);

// The element, as the page keeps it: hidden by opacity, still in the document, holding its last sentence and the undo chip.
const chip = { nodeType: 1, tagName: 'BUTTON', id: 'vpToastUndo', textContent: 'Undo' };
const el = {
  nodeType: 1,
  id: 'vpToast',
  _text: 'Saved to your library',
  children: [chip],
  get textContent() { return this._text; },
  set textContent(v) { this._text = String(v); this.children = []; },
  style: {},
  classList: { add() {}, remove() {}, contains() { return false; } },
  setAttribute() {}, removeAttribute() {}, getAttribute() { return null; },
  contains() { return true; },
  appendChild(c) { this.children.push(c); return c; }, removeChild(c) { this.children = this.children.filter((x) => x !== c); return c; },
};

// Everything the hide path may reach that this guard does not model is a no-op, so an unrelated branch cannot turn the
// check into an error instead of a verdict.
const stubs = { toastEl: el, toastQueue9263: [], toastNext9263() {}, document: { getElementById: () => el, activeElement: { blur() {} } }, window: {} };
const scope = new Proxy(stubs, {
  has: () => true,
  get: (t, k) => (k in t ? t[k] : (typeof k === 'string' ? () => undefined : undefined)),
});

// Say what this measured before asserting: the page's script list, how many hide paths it carries, and whether the one
// measured has the fix, so a failure inside a landing names the copy it read.
const definitions = src.split('function hideToast3449(').length - 1;
console.log('round13707: page names ' + named.join(', ') + '; ' + definitions + ' hide path(s) in the assembled page; ' +
  'measuring the last, which ' + (hideSource.indexOf('toastEl.textContent = ""') >= 0 ? 'has' : 'does NOT have') + ' the fix');

new Function('__s', 'with (__s) {' + hideSource + '\nhideToast3449();\n}')(scope);

assert.strictEqual(el.textContent, '',
  'a note that has gone leaves no text behind, but the element still reads ' + JSON.stringify(el.textContent));
assert.strictEqual(el.children.length, 0, 'the undo chip goes with the text, but ' + el.children.length + ' child node(s) stayed');
console.log('ok - the note empties itself when it goes (' + bundleName + ')');
