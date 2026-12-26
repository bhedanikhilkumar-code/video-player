// Round 10026 (worker 11): the rate confirmation says "Rated 1 star", not "Rated 1 stars".
//
// Round 9830 fixed the five star buttons in the Rate backlog card, whose aria-labels are built from "Rate {n} stars" and
// asked for "1 stars". The confirmation after the tap is built from a different row, "Rated {n} stars", and still said
// "Rated 1 stars" for the one-star tap - the same defect in the sibling sentence, left behind by the first fix.
//
// This drives the card's own rate() through its own paint(): one tap on one star, one tap on three.
//
// Mutation check: put the unconditional replace back and the first assertion goes red with "Rated 1 stars".
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

const anchor = 'var host = $("listsCsv")';
const at = html.indexOf(anchor);
assert.ok(at > 0, 'the Rate backlog card is where this test expects it');
const start = html.lastIndexOf('(function () {', at);
assert.ok(start > 0, 'the card block has a start');
const endMark = 'host.parentNode.insertBefore(card, host.nextSibling);';
const afterInsert = html.indexOf(endMark, at);
assert.ok(afterInsert > at, 'the card block has a start marker');
// the block ends with its own paint() call; find the matching })(); after the insert line
const blockEnd = html.indexOf('})();', afterInsert);
assert.ok(blockEnd > afterInsert, 'the card block has an end');
const block = html.slice(start, blockEnd + 5);

const toasts = [];
const rates = {};
const made = [];
function el(tag) {
  const e = {
    tagName: tag, id: '', className: '', textContent: '', dir: '', style: { cssText: '' }, innerHTML: '',
    children: [],
    parentNode: { insertBefore() {} }, nextSibling: null,
    setAttribute() {}, addEventListener(ev, fn) { (this.handlers = this.handlers || {})[ev] = fn; },
    appendChild(c) { this.children.push(c); return c; },
    querySelector() { return { textContent: '' }; }
  };
  made.push(e);
  return e;
}
const ctx = vm.createContext({
  TR_MSG: {},
  prefs: { lang: 'en' },
  lib: { favs: [{ id: 'vid1', title: 'One video' }], hist: [] },
  $: (id) => (id === 'listsCsv' ? el('div') : el('div')),
  document: { createElement: el },
  localStorage: { getItem: () => null, setItem: (k, v) => { rates[k] = v; } },
  window: { __vpRateMap9905: () => ({}), dispatchEvent() {}, addEventListener() {} },
  storageWarn() {},
  renderLib() {},
  findIn: (arr, id) => (arr || []).findIndex((x) => x && x.id === id),
  customName480: () => '',
  toast(m) { toasts.push(m); },
  T: (x) => x,
  Event: function () {},
  setTimeout: (f) => f()
});
vm.runInContext(block, ctx);

// one tap on one star, through the button the card itself built
function tap(n) {
  const btn = made.filter((e) => e.handlers && e.handlers.click && new RegExp('^★' + n + '$').test(e.textContent))[0];
  assert.ok(btn, 'the card built a button for ' + n + ' star(s)');
  btn.handlers.click();
}

toasts.length = 0;
tap(1);
assert.ok(toasts.some((t) => /^Rated 1 star$/.test(t)), 'one star is announced as one star: ' + JSON.stringify(toasts));
assert.ok(!toasts.some((t) => /Rated 1 stars/.test(t)), 'and never as one stars: ' + JSON.stringify(toasts));

toasts.length = 0;
tap(3);
assert.ok(toasts.some((t) => /^Rated 3 stars$/.test(t)), 'three stars still read as three stars: ' + JSON.stringify(toasts));

console.log('PASS the rate confirmation says one star for one star');
