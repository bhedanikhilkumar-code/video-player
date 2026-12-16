// Which lines are marked silent, and does any of them carry a sentence a person needs?
//
// Round 9918 found the shape this script exists to catch: #sleepLabel was marked aria-live="off" because it ticks every
// second, and the same line carried "Load a video first, then set this." - a refusal to something the person had just
// done, written into a line that never speaks. 9919 listed the lines this lane had silenced by hand and asked of each
// whether it could hold an answer. This asks the same question of the whole app, from the code.
//
// A sentence is treated as an answer when it reads as a refusal, a confirmation or an instruction - the sentences a
// person needs - rather than a measurement or a state. The list of patterns is deliberately short and visible: a line it
// flags is a question to check, not a verdict, and a line it does not flag is only as good as the pattern.
//
// Usage: node scripts/check-silent-answer-lines.cjs [app-*.js]
const fs = require('node:fs');
const path = require('node:path');

function acorn() {
  try { return require('acorn'); }
  catch (err) {
    console.error('check-silent-answer-lines: this worktree has no acorn parser (a devDependency). Run `npm install` here.');
    process.exit(2);
  }
}

const ANSWER = /(Try again|could not|Could not|cannot|can't|is full|may be lost|not saved|refused|Nothing saved|No saved|Load a video first|finished|stopped|restored|Restored|forgotten|will stop|left out)/;

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
let bundle = process.argv[2];
if (!bundle) {
  const named = [...html.matchAll(/app-1\.[0-9a-f]{10}\.js/g)].map((m) => m[0]);
  if (!named.length) { console.error('check-silent-answer-lines: index.html names no app bundle'); process.exit(2); }
  bundle = named[0];
}
const src = fs.readFileSync(path.join(root, bundle), 'utf8');

// 1. every element the markup marks silent
const silent = new Map();
for (const m of html.matchAll(/<[^>]{0,500}?id="([A-Za-z0-9_:-]+)"[^>]{0,500}?>/g)) {
  if (/aria-live="off"/.test(m[0])) silent.set(m[1], 'markup');
}
// 2. every element a script marks silent, named in a list of ids - and only when that list's callback really sets
// aria-live="off". A list of ids in a forEach is not evidence of anything: the first version of this scan treated every
// such array as a silence policy and counted three reminder chips ("In 1 hour", "Tonight 8 pm", "Tomorrow 9 am") as
// silent lines, when that array only disables them.
for (const m of src.matchAll(/\[\s*((?:"[A-Za-z0-9_:-]+"\s*,\s*)*"[A-Za-z0-9_:-]+")\s*\]\.forEach\(function \(id\)\s*\{([\s\S]{0,600}?)\}\)/g)) {
  if (!/setAttribute\(\s*["']aria-live["']\s*,\s*["']off["']\s*\)/.test(m[2])) continue;
  for (const id of m[1].match(/"[A-Za-z0-9_:-]+"/g) || []) silent.set(id.slice(1, -1), 'script');
}
for (const m of src.matchAll(/([A-Za-z0-9_$]+)\.setAttribute\("aria-live",\s*"off"\)/g)) silent.set(m[1], 'script (by variable)');

// 3. every sentence written into one of them
const ast = acorn().parse(src, { ecmaVersion: 2022, sourceType: 'script', allowReturnOutsideFunction: true });
const varToId = new Map();
const writes = new Map();
(function walk(node) {
  if (!node || typeof node.type !== 'string') return;
  if (node.type === 'VariableDeclarator' && node.id && node.id.name && node.init && node.init.type === 'CallExpression') {
    const a = node.init.arguments && node.init.arguments[0];
    if (a && a.type === 'Literal' && typeof a.value === 'string') varToId.set(node.id.name, a.value);
  }
  if (node.type === 'AssignmentExpression' && node.left && node.left.type === 'MemberExpression' && node.left.property &&
      (node.left.property.name === 'textContent' || node.left.property.name === 'innerHTML')) {
    const obj = node.left.object;
    let id = null;
    if (obj.type === 'CallExpression' && obj.arguments && obj.arguments[0] && obj.arguments[0].type === 'Literal') id = obj.arguments[0].value;
    else if (obj.type === 'Identifier' && varToId.has(obj.name)) id = varToId.get(obj.name);
    if (id && silent.has(id)) {
      const rhs = node.right;
      let text = null;
      if (rhs && rhs.type === 'CallExpression' && rhs.callee && rhs.callee.name === 'T' && rhs.arguments[0] && rhs.arguments[0].type === 'Literal') text = rhs.arguments[0].value;
      else if (rhs && rhs.type === 'Literal' && typeof rhs.value === 'string') text = rhs.value;
      if (text) {
        if (!writes.has(id)) writes.set(id, new Set());
        // A line that is silent by default can be flipped per write (rule 9's second shape). The scan cannot prove the
        // flip covers this sentence, but it can see one in the same statement, and saying so keeps a handled line out of
        // the queue of things to fix.
        const near = src.slice(Math.max(0, node.start - 220), node.start);
        writes.get(id).add(text + (/"aria-live",\s*"polite"/.test(near) ? ' [flipped per write nearby]' : ''));
      }
    }
  }
  for (const k of Object.keys(node)) {
    const v = node[k];
    if (Array.isArray(v)) for (const c of v) walk(c);
    else if (v && typeof v.type === 'string') walk(v, typeof v === 'object' ? v : v);
  }
})(ast);

const rows = [];
for (const [id, how] of silent) {
  const texts = [...(writes.get(id) || [])];
  const answers = texts.filter((t) => ANSWER.test(t));
  rows.push({ id, how, n: texts.length, answers });
}
rows.sort((a, b) => b.answers.length - a.answers.length || a.id.localeCompare(b.id));

console.log('check-silent-answer-lines: ' + bundle);
console.log('  lines marked silent: ' + rows.length);
console.log('  of those, carrying a sentence that reads as an answer: ' + rows.filter((r) => r.answers.length).length);
const unhandled = rows.filter((r) => r.answers.some((a) => !/\[flipped per write nearby\]/.test(a)));
for (const r of rows.filter((x) => x.answers.length)) {
  const handled = r.answers.every((a) => /\[flipped per write nearby\]/.test(a));
  console.log('    ' + r.id.padEnd(20) + '(' + r.how + ') ' + (handled ? 'handled per write' : 'NOT HANDLED') + ' ' + JSON.stringify(r.answers.slice(0, 2)));
}
console.log('  lines to look at: ' + unhandled.length);
console.log('  Caveat: the patterns are a short visible list, not a proof. A flagged line is a question to check -');
console.log('  does the sentence deserve to be heard, and if so should it be marked per write (docs/guard-discipline.md,');
console.log('  rule 9) - and a line that is not flagged is only as good as the pattern that missed it.');
