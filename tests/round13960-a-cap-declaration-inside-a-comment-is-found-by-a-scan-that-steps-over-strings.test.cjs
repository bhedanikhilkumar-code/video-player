/* Round 13960 (w3-storage): a cap declaration inside a comment is found by a scan that steps over strings, template
   literals and regexes - and a marker carried in a string no longer shifts it.

   13820's guard asked whether a cap declaration sat before the end of the bundle's leading comment and read "before the end"
   as "inside", so it called MOMENT_CAP - declared in the page's preamble, before that comment opens, and live when the page
   runs - a commented-out declaration, and it went red on main. The scan now answers the question the guard meant: is this
   offset inside a comment at all. */
const assert = require('node:assert/strict');
const html = require('./page-source.cjs')();
const { spans, insideAny } = require('./comment-spans.cjs');

const open = html.indexOf('/* Round 13742');
assert.ok(open >= 0, 'the bundle still opens with the comment this scan is about');
const page = spans(html);
const lead = insideAny(page, open + 3);
assert.ok(lead, 'the leading comment is a span of its own');
assert.ok(lead[1] - lead[0] > 200, 'the leading comment is longer than a marker pair: ' + (lead[1] - lead[0]));

const decls = [...html.matchAll(/var\s+([A-Z][A-Z0-9_]*_CAP)\s*=\s*\d+;/g)];
assert.ok(decls.length >= 6, 'the page declares its caps where this scan can find them: ' + decls.length);
const inside = decls.filter((m) => insideAny(page, m.index)).map((m) => m[1] + '@' + m.index);
assert.deepEqual(inside, [], 'no cap declaration sits inside a comment: ' + inside.join(', '));
const moment = decls.filter((m) => m[1] === 'MOMENT_CAP');
assert.equal(moment.length, 1, 'MOMENT_CAP is declared once');
assert.equal(insideAny(page, moment[0].index), null, 'MOMENT_CAP sits before the leading comment and outside it - a live declaration');

const mutation = [
  'var note = "the page says /* here";',
  'var LATER_CAP = 50;',
  '/* a real comment */',
  'var QUEUE_CAP = 50;',
  'var s = `a template with /* inside`;',
  'var NOTES_CAP = 200;',
  'var r = /\\/*/;',
  'var BIN_CAP = 20;',
].join('\n');
const mut = spans(mutation);
for (const name of ['LATER_CAP', 'QUEUE_CAP', 'NOTES_CAP', 'BIN_CAP']) {
  const at = mutation.indexOf('var ' + name);
  assert.equal(insideAny(mut, at), null, name + ' is outside every comment: a marker in a string, a template or a regex is text');
}
const naiveClose = mutation.indexOf('*/');
assert.ok(mutation.indexOf('var LATER_CAP') < naiveClose, 'the marker in the string does end the naive span before LATER_CAP');

const commented = 'var ok = 1;\n/*\nvar HIDDEN_CAP = 7;\n*/\nvar VISIBLE_CAP = 8;\n';
const cs = spans(commented);
assert.ok(insideAny(cs, commented.indexOf('var HIDDEN_CAP')), 'a declaration inside a block comment is inside it');
assert.equal(insideAny(cs, commented.indexOf('var VISIBLE_CAP')), null, 'a declaration after the comment is outside it');

console.log('PASS a cap declaration inside a comment is found by a scan that steps over strings, templates and regexes, a marker in a string no longer shifts it, and MOMENT_CAP reads as the live declaration it is');
