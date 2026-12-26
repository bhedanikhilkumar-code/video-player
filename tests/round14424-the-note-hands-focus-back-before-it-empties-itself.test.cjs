// Round 14424 (w2): the note hands focus back before it empties itself.
//
// Round 13707 made the note empty its text when it goes, so nothing reads a sentence that is no longer true. Emptying the
// note removes its children, and the close button and the Undo chip are children: when one of them had focus, hideToast
// then asked whether the note held the active element, found it did not, and returned before handing focus back.
//
// This guard drives the real hide path out of the page the browser assembles, with focus inside the note, and asserts both
// halves of what the hide owes: the note is empty, and the element that had focus before the note has it again.
const path = require('path');
const fs = require('fs');
const assert = require('assert');
// Round 9351: the page is read the way a browser assembles it, through the helper, never by reading index.html directly.
const pageSource = require('./page-source.cjs');

const root = path.resolve(__dirname, '..');
const named = pageSource.namedScripts(root).filter((n) => /^app-1\.[0-9a-f]{10}\.js$/.test(n));
assert.ok(named.length > 0, 'the page names no app-1 bundle');
const src = pageSource(root);

// Which copy this measures, and how many there are: a page that still names an old bundle carries more than one.
const definitions = src.split('function hideToast3449(').length - 1;
const start = src.lastIndexOf('function hideToast3449(');
if (start >= 0) {
  const hasFix = src.slice(start, start + 4000).indexOf('Round 14424') >= 0;
  const diag = 'page names ' + named.join(', ') + '; ' + definitions + ' hide path(s); the one measured ' +
    (hasFix ? 'has' : 'does NOT have') + ' the fix';
  try { require('fs').writeFileSync(require('path').join(__dirname, 'round14424-last.txt'), diag); } catch (e) {}
  console.log('round14424: ' + diag);
}
assert.ok(start >= 0, 'no hideToast3449 in the assembled page');
let i = src.indexOf('{', start), depth = 0, end = -1;
for (let j = i; j < src.length; j++) {
  if (src[j] === '{') depth++;
  else if (src[j] === '}') { depth--; if (depth === 0) { end = j + 1; break; } }
}
assert.ok(end > 0, 'could not delimit hideToast3449');
const hideSource = src.slice(start, end);

function run(children) {
  const back = { isConnected: true, offsetParent: {}, focused: 0, focus() { this.focused++; } };
  const el = {
    nodeType: 1, id: 'vpToast', children: children.slice(), style: {},
    _text: '', _back3449: back,
    get textContent() { return this._text; },
    set textContent(v) { this._text = String(v); this.children = []; },
    classList: { add() {}, remove() {}, contains() { return false; } },
    setAttribute() {}, removeAttribute() {}, getAttribute() { return null; },
    appendChild(c) { this.children.push(c); return c; },
    contains(node) { return node === this || this.children.indexOf(node) >= 0; },
    querySelector() { return null; }, querySelectorAll() { return []; },
    getAnimations() { return []; }, matches() { return false; },
  };
  const focusedChild = children[0];
  const stubs = {
    toastEl: el, toastQueue9263: [], toastNext9263() {}, clearTimeout() {},
    document: { activeElement: focusedChild, getElementById: () => el },
    window: {},
  };
  const scope = new Proxy(stubs, { has: () => true, get: (t, k) => (k in t ? t[k] : (typeof k === 'string' ? () => undefined : undefined)) });
  new Function('__s', 'with (__s) {' + hideSource + '\nhideToast3449();\n}')(scope);
  return { el, back };
}

for (const [what, child] of [
  ['the close button', { nodeType: 1, tagName: 'BUTTON', id: 'vpToastClose' }],
  ['the undo chip', { nodeType: 1, tagName: 'BUTTON', id: 'vpToastUndo' }],
]) {
  const { el, back } = run([child]);
  assert.strictEqual(back.focused, 1,
    'focus was on ' + what + ' inside the note when it went, so the element that had focus before the note must get it back');
  assert.strictEqual(el.textContent, '', 'the note must still leave no text behind when it goes');
}
console.log('ok - the note hands focus back before it empties itself (' + named[0] + ')');
