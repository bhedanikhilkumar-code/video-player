// Round 13825 (w3-storage): the five cap guards run the page, and no cap declaration may sit inside the leading comment.
//
// Round 13820 found four caps declared inside the bundle's opening block comment, and every guard watching them was green,
// because each found its declaration with a regex over the page's text. A regex cannot tell a line the page runs from a line
// inside a comment. This guard keeps the repair in place from both ends: it refuses any cap declaration that sits inside the
// comment (naming the constant and its offset), it reads every cap back from a running page, and it refuses a cap guard that
// has gone back to reading text only.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = require('./page-source.cjs')();

const CAPS = ['QUEUE_CAP', 'LATER_CAP', 'BIN_CAP', 'CHAN_CAP', 'LYR_CAP', 'NOTES_CAP'];

// 1. No cap declaration inside the leading comment, by name and offset.
const open = html.indexOf('/* Round 13742');
assert.ok(open >= 0, 'the bundle still opens with the comment this guard is about');
const close = html.indexOf('*/', open);
assert.ok(close > open, 'that comment still closes');
const decls = [...html.matchAll(/var\s+([A-Z][A-Z0-9_]*_CAP)\s*=\s*\d+;/g)];
assert.ok(decls.length >= CAPS.length, 'the page declares its caps where this guard can find them: ' + decls.length);
// Round 15450 (w3-storage): this counted every declaration before the comment's close as inside it, so a cap declared
// before the comment opens (MOMENT_CAP, after a landing moved it ahead of the opening block) was reported as sitting
// in the comment - 'MOMENT_CAP@539687' with the comment opening at a higher offset. Inside means between the opening and the close.
const inside = decls.filter((m) => m.index >= open && m.index < close).map((m) => m[1] + '@' + m.index);
assert.deepEqual(inside, [], 'no cap declaration sits inside the leading comment: ' + inside.join(', '));

// 2. Every cap is a number once the page runs from its opening comment up to the end of that declaration. A declaration inside
//    the comment leaves the name undefined, and an unterminated comment does not even parse - neither can pass here.
for (const name of CAPS) {
  const at = html.indexOf('var ' + name + ' = ');
  assert.ok(at > open, name + ' is declared in the page: ' + at);
  const end = html.indexOf(';', at) + 1;
  const ctx = vm.createContext({ window: {} });
  vm.runInContext(html.slice(open, end), ctx);
  assert.equal(typeof ctx[name], 'number', name + ' is a number once the page runs: ' + typeof ctx[name]);
}

// 3. Each cap guard still executes the page rather than only matching its text.
const GUARDS = [
  'round13712-the-queue-cap-is-one-number.test.cjs',
  'round13737-the-watch-later-cap-is-one-number.test.cjs',
  'round13762-the-bin-cap-is-one-number.test.cjs',
  'round13807-the-lyrics-cap-is-one-number.test.cjs',
  'round13817-the-notes-cap-is-one-number.test.cjs'
];
for (const g of GUARDS) {
  const src = fs.readFileSync(path.join(__dirname, g), 'utf8');
  assert.ok(src.includes('once the page runs'), g + ' reads its cap back from a running page');
  assert.ok(src.includes('vm.runInContext(html.slice(open, end), ctx)'), g + ' executes the page up to its declaration');
}

console.log('PASS no cap declaration sits inside the leading comment, every cap is a number when the page runs, and all five cap guards run the page');
