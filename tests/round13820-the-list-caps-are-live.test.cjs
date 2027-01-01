// Round 13820 (w3-storage): the four list caps are declared where the page can read them.
//
// Four rounds declared their cap with a line inserted after the bundle's first line. The bundle opens with a block comment that
// does not close for another 1,900 characters, so every one of those declarations was inside the comment and nothing executed
// it. Reading an undeclared name throws, so the restore died at the first store that compared against one and every store after
// it never came back - round 13516's guard is the one that said so.
//
// This guard does not take the caps from a fixture: it executes the bundle's own opening in a bare context and reads them back.
// A declaration inside the comment leaves them undefined and this goes red, which is exactly what the four rounds missed.
const assert = require('node:assert/strict');
const vm = require('node:vm');

// The page as a browser assembles it - through the helper, never index.html alone.
const html = require('./page-source.cjs')();

const CAPS = [['BIN_CAP', 20], ['CHAN_CAP', 30], ['LYR_CAP', 100], ['NOTES_CAP', 200]];

// 1. Each cap is declared once, and past the leading comment.
const open = html.indexOf('/* Round 13742');
assert.ok(open >= 0, 'the bundle still opens with the comment this round is about');
const close = html.indexOf('*/', open);
assert.ok(close > open, 'that comment still closes');
for (const [name, value] of CAPS) {
  const decl = html.match(new RegExp('var ' + name + ' = (\\d+);', 'g')) || [];
  assert.equal(decl.length, 1, name + ' is declared once: ' + decl.join(', '));
  assert.equal(decl[0], 'var ' + name + ' = ' + value + ';', name + ' carries the shipped number: ' + decl[0]);
  assert.ok(html.indexOf('var ' + name + ' = ' + value + ';') > close,
    name + ' is declared after the comment, not inside it');
}

// 2. Behaviour: the page's own opening executes and the caps come out as numbers. This is the check that would have caught the
//    four rounds: a declaration inside the comment leaves the name undefined here.
const cut = html.indexOf('window.__vpAddStyle', close);
assert.ok(cut > close, 'the first statement after the comment is where this guard expects it');
const ctx = vm.createContext({ window: {} });
vm.runInContext(html.slice(open, cut), ctx);
for (const [name, value] of CAPS) {
  assert.equal(typeof ctx[name], 'number', name + ' is a number once the page runs: ' + typeof ctx[name]);
  assert.equal(ctx[name], value, name + ' is the shipped number once the page runs: ' + ctx[name]);
}

console.log('PASS the four list caps are declared past the leading comment and are numbers when the page runs');

// Round 13825 (w3-storage): the insertion rule is what caused 13820's bug, so it is refused here by name rather than left to the
// next prep's care. Round 13960 (w3-storage): that rule was asked as "does this declaration sit before the end of the leading
// comment", and it read "before the end" as "inside" - MOMENT_CAP is declared in the page's preamble, before that comment
// opens, and it is live when the page runs, so the scan called a live declaration a commented-out one and this file went red
// on main. It asks the question it meant now: is this offset inside a comment at all, found by a scan that steps over
// strings, templates and regexes (tests/comment-spans.cjs).
{
  const { spans, insideAny } = require('./comment-spans.cjs');
  const open = html.indexOf('/* Round 13742');
  const page = spans(html);
  assert.ok(open >= 0 && insideAny(page, open + 3), 'the bundle still opens with the comment this scan is about');
  const decls = [...html.matchAll(/var\s+([A-Z][A-Z0-9_]*_CAP)\s*=\s*\d+;/g)];
  assert.ok(decls.length >= 6, 'the page declares its caps where this scan can find them: ' + decls.length);
  // The name and the byte offset, both: 'a cap is inside a comment' without the name sends the next person hunting.
  const inside = decls.filter((m) => insideAny(page, m.index)).map((m) => m[1] + '@' + m.index);
  assert.deepEqual(inside, [], 'no cap declaration sits inside a comment: ' + inside.join(', '));
}
