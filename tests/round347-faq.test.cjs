// Run: node tests/round347-faq.test.cjs. No dependencies.
// The Help search filters questions, never the library's storage/backup cards.
// Round 9180 moved items() off its one-line shape (a What's new <details class="faq"> inside the
// help section was being counted as a question and put back on screen by its own paint), and
// rounds 9198 added the English fallback the search reads. The test slices the current block from
// items() to the input listener and supplies the window helpers that block calls, so the
// assertions are the same ones: the query selects #help details.faq, a non-matching question is
// hidden, the storage card is left alone, and an empty box clears everything.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const h = fs.readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
const i = h.indexOf('    function items() {');
assert(i > 0, 'items() must exist');
const block = h.slice(i, h.indexOf('    box.addEventListener', i));
assert.ok(block.includes('document.querySelectorAll("#help details.faq")'), 'items() reads the help questions');
let selector = '';
const faq = { textContent: 'download', open: false, hidden: false, getAttribute: () => null, setAttribute() {}, removeAttribute() {}, querySelectorAll: () => [], closest: () => null };
const storage = { hidden: false, textContent: 'storage and backup', getAttribute: () => null, setAttribute() {}, removeAttribute() {}, querySelectorAll: () => [], closest: () => null };
const c = vm.createContext({
  document: { querySelectorAll(s) { selector = s; return s === '#help details.faq' ? [faq] : [faq, storage]; } },
  box: { value: 'nonsense' }, msg: {}, T: x => x,
  window: { __vpFoldHi: x => String(x).toLowerCase(), __vpCountLine: () => 'One of 1 questions' }
});
vm.runInContext(block, c);
c.run();
assert.equal(selector, '#help details.faq');
assert.equal(faq.hidden, true);
assert.equal(storage.hidden, false);
assert.match(c.msg.textContent, /No question/);
c.box.value = '';
c.run();
assert.equal(faq.hidden, false);
console.log('Round 347 Help search filters only FAQ questions, never library storage/backup cards.');
