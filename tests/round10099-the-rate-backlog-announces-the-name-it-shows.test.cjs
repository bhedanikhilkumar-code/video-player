// Round 10099 (worker 11): the rate backlog's star buttons announce the name the row shows.
//
// Each unrated row prints the video's name with the person's own name for it first - customName480(id) || title || id - and
// the five star buttons beside it carry an aria-label built from title || id alone. A video the person renamed is read out
// under a different name than the one on the screen, which is the one thing an accessible name is for. The row computes the
// name once and both use it.
//
// Mutation check: put the aria-label back on (x.title || x.id) and the assertion goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

const anchor = html.indexOf('t.style.cssText = "overflow:hidden;text-overflow:ellipsis;white-space:nowrap";');
assert.ok(anchor > 0, 'the rate backlog row is where this test expects it');
let start = html.lastIndexOf('var nm10099', anchor);
if (start < 0) start = html.lastIndexOf('var t = document.createElement("span")', anchor);
const tail = '})(n);';
const end = html.indexOf(tail, start) + tail.length;
const code = html.slice(start, end);
assert.ok(/aria-label/.test(code), 'the slice carries the star buttons');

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
  rate() {}, T: (x) => x
});
vm.runInContext(code, ctx);

const label = made[0].textContent;
const buttons = made.filter((e) => e.attrs['aria-label']);
assert.equal(buttons.length, 5, 'five star buttons');
assert.ok(label === 'My own name', 'the row prints the person\'s own name: ' + JSON.stringify(label));
assert.ok(buttons[0].getAttribute('aria-label').indexOf('My own name') >= 0,
  'and the star announces the same name: ' + JSON.stringify(buttons[0].getAttribute('aria-label')));

console.log('PASS the rate backlog star buttons announce the name the row shows');
