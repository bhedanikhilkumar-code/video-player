// Round 10121 (worker 11): the favourites dust list's "+ Queue" button names the video the way its row does.
//
// The row prints customName480(id) || title || id; the button beside it labelled with title || id alone, so a renamed favourite
// was announced under a name the person never gave it. Same repair as rounds 10099 and 10120: one name, computed once, used by
// both.
//
// Mutation check: put the label back on (x.title || x.id) and the assertion goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

const anchor = html.indexOf('var b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.textContent = T("+ Queue");');
assert.ok(anchor > 0, 'the dust list button is where this test expects it');
let start = html.lastIndexOf('var nm10121', anchor);
if (start < 0) start = html.lastIndexOf('var t = document.createElement("span"); t.dir = "auto";', anchor);
assert.ok(start > 0 && start < anchor, 'the row name is in the slice');
const end = html.indexOf(';', html.indexOf('setAttribute("aria-label"', anchor)) + 1;
const code = html.slice(start, end);
assert.ok(/aria-label/.test(code), 'the slice carries the button label');

function el() {
  return {
    style: {}, textContent: '', attrs: {},
    setAttribute(k, v) { this.attrs[k] = v; },
    getAttribute(k) { return this.attrs[k]; },
    addEventListener() {}, appendChild() {}
  };
}
const made = [];
const ctx = vm.createContext({
  TR_MSG: {},
  x: { id: 'AAAAAAAAAAA', title: 'raw title' },
  customName480: (id) => (id === 'AAAAAAAAAAA' ? 'My own name' : ''),
  document: { createElement: () => { const e = el(); made.push(e); return e; } },
  add() {}, T: (x) => x
});
vm.runInContext(code, ctx);

const row = made[0];
const button = made.find((e) => e.attrs['aria-label']);
assert.ok(row && /My own name/.test(row.textContent), 'the row prints the person\'s own name: ' + JSON.stringify(row && row.textContent));
assert.ok(button, 'the button is built');
assert.ok(/My own name/.test(button.getAttribute('aria-label')),
  'and the button announces the same name: ' + JSON.stringify(button.getAttribute('aria-label')));

console.log('PASS the dust list button names the video the way its row does');
