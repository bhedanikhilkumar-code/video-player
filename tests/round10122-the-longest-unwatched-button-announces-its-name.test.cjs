// Round 10122 (worker 11): the Longest unwatched button announces the name it prints.
//
// The button's visible text builds the name as customName480(id) || title || titleFor(id) || "Video <id>", and its aria-label
// built the same name as title || id. The row on screen and the label disagree about the same video - the worst of the census
// survivors, because both are in one element. One name, computed once, used by both.
//
// Mutation check: put the label back on (pick.title || pick.id) and the assertion goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

const anchor = html.indexOf('btn.setAttribute("aria-label", T("Play the favourite you have not watched for the longest time")');
assert.ok(anchor > 0, 'the Longest unwatched button is where this test expects it');
let start = html.lastIndexOf('var nm10122', anchor);
if (start < 0) start = html.lastIndexOf('btn.textContent =', anchor);
assert.ok(start > 0 && start < anchor, 'the visible text is in the slice');
const end = html.indexOf(';', anchor) + 1;
const code = html.slice(start, end);
assert.ok(/aria-label/.test(code) && /Longest unwatched/.test(code), 'the slice is the button');

function makeBtn() {
  return {
    textContent: '', hidden: true, attrs: {},
    setAttribute(k, v) { this.attrs[k] = v; },
    getAttribute(k) { return this.attrs[k]; }
  };
}

const btn = makeBtn();
const ctx = vm.createContext({
  TR_MSG: {},
  pick: { id: 'AAAAAAAAAAA', title: 'raw title' },
  age: 'today',
  customName480: (id) => (id === 'AAAAAAAAAAA' ? 'My own name' : ''),
  titleFor: () => 'looked up title',
  btn: btn,
  T: (x) => x
});
vm.runInContext(code, ctx);

assert.ok(/My own name/.test(btn.textContent), 'the button prints the person\'s own name: ' + JSON.stringify(btn.textContent));
assert.ok(/My own name/.test(btn.getAttribute('aria-label')),
  'and announces the same name: ' + JSON.stringify(btn.getAttribute('aria-label')));

console.log('PASS the Longest unwatched button announces the name it prints');
