// Which answer sentences are written into lines that never speak at all?
//
// scripts/check-silent-answer-lines.cjs asks the first half of this question: is an answer written into a line this app
// has deliberately silenced (aria-live="off")? This asks the other half: is an answer written into a line that has no
// live region at all, neither marked live nor marked silent - a hint paragraph that a screen reader will never read out
// when it changes? A line with no live region is the commoner fault of the two, because it is the default: nothing has
// to be marked for a sentence to be missed.
//
// The hard part is knowing which lines ARE live, because this app mostly does not say so in its markup - it assigns
// roles from its own script at boot (round 10042 measured the difference: a markup-only pass reads 39 answer lines that
// are not live, while the booted page has 358 live lines and only 14 of those writes are really unannounced). So the
// live set is read from four places, and the run prints how many it got from each:
//   1. the page's markup - aria-live="polite"/"assertive", role="status"/"alert"/"log";
//   2. markup the script builds - an innerHTML template carrying one of those attributes, whose element has an id;
//   3. setAttribute calls on an id literal - $("x").setAttribute("role", "status") and its aria-live form;
//   4. setAttribute calls on an element variable whose id that script assigns from a literal - var el = createElement();
//      el.id = "x"; el.setAttribute("role", "status").
// A line is silent if its markup says aria-live="off"; silent lines are the other scan's business and are counted here
// only so they are not reported twice.
//
// Usage: node scripts/check-unannounced-answers.cjs [app-*.js]
const fs = require('node:fs');
const path = require('node:path');
const pageSource = require('../tests/page-source.cjs');

function acorn() {
  try { return require('acorn'); }
  catch (err) {
    console.error('check-unannounced-answers: this worktree has no acorn parser (a devDependency). Run `npm install` here.');
    process.exit(2);
  }
}

const ANSWER = /(Try again|could not|Could not|cannot|can't|is full|may be lost|not saved|refused|Nothing saved|No saved|Load a video first|finished|stopped|restored|Restored|forgotten|will stop|left out|Nothing matches)/;
// The page's markup uses double quotes; the templates the script builds use single ones, so both are read here.
const LIVE_ATTR = /aria-live=["'](polite|assertive)["']|role=["'](status|alert|log)["']|role=status/;

const root = path.resolve(__dirname, '..');
const assembled = pageSource();
const blocks = [...assembled.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
let src;
let bundle;
if (process.argv[2]) {
  bundle = process.argv[2];
  try { src = fs.readFileSync(path.resolve(root, bundle), 'utf8'); }
  catch (err) { console.error('check-unannounced-answers: cannot read ' + bundle + ' (' + err.code + ')'); process.exit(2); }
} else {
  const named = assembled.match(/<script\b[^>]*\bsrc="([^"]+\.js)"[^>]*>/);
  if (named) {
    console.error('check-unannounced-answers: the page still names ' + named[1] + ' and tests/page-source.cjs could not inline it, so this would measure a page with no script in it. Check the file is in this tree.');
    process.exit(2);
  }
  src = blocks.sort((a, b) => b.length - a.length)[0] || '';
  if (!src) { console.error('check-unannounced-answers: the page assembles no script block at all, so there is nothing to measure.'); process.exit(2); }
  bundle = 'the app script the page assembles (' + src.length + ' chars)';
}
const markup = assembled.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '');

const live = new Map();
const silent = new Map();
function readTags(text, how) {
  for (const m of text.matchAll(/<[^>]{0,600}?>/g)) {
    const tag = m[0];
    const id = (tag.match(/id=["']([^"']+)["']/) || [])[1];
    if (!id) continue;
    if (/aria-live=["']off["']/.test(tag)) silent.set(id, how);
    else if (LIVE_ATTR.test(tag)) live.set(id, how);
  }
}
readTags(markup, 'markup');
readTags(src, 'script (built markup)');
// The same two script forms the silent-line scan reads for aria-live="off", so the two scans agree on which lines are
// silent: a list of ids whose callback sets aria-live="off", and a single element set that way by variable.
for (const m of src.matchAll(/\[\s*((?:"[A-Za-z0-9_:-]+"\s*,\s*)*"[A-Za-z0-9_:-]+")\s*\]\.forEach\(function \(id\)\s*\{([\s\S]{0,600}?)\}\)/g)) {
  if (!/setAttribute\(\s*["']aria-live["']\s*,\s*["']off["']\s*\)/.test(m[2])) continue;
  for (const id of m[1].match(/"[A-Za-z0-9_:-]+"/g) || []) silent.set(id.slice(1, -1), 'script');
}
for (const m of src.matchAll(/([A-Za-z0-9_$]+)\.setAttribute\("aria-live",\s*"off"\)/g)) silent.set(m[1], 'script (by variable)');
for (const m of src.matchAll(/(?:\$\(\s*["']([A-Za-z0-9_:-]+)["']\s*\)|getElementById\(\s*["']([A-Za-z0-9_:-]+)["']\s*\))\s*\.setAttribute\(\s*["'](?:role|aria-live)["']\s*,\s*["'](?:status|alert|log|polite|assertive)["']/g)) live.set(m[1] || m[2], 'script (by id)');
const varToId = new Map();
for (const m of src.matchAll(/\b([A-Za-z0-9_$]+)\.id\s*=\s*["']([A-Za-z0-9_:-]+)["']/g)) varToId.set(m[1], m[2]);
for (const m of src.matchAll(/\b([A-Za-z0-9_$]+)\.setAttribute\(\s*["'](?:role|aria-live)["']\s*,\s*["'](?:status|alert|log|polite|assertive)["']/g)) {
  if (varToId.has(m[1])) live.set(varToId.get(m[1]), 'script (by variable)');
}
const howMany = (how) => [...live.values()].filter((h) => h === how).length;

const ast = acorn().parse(src, { ecmaVersion: 2022, sourceType: 'script', allowReturnOutsideFunction: true });
const idOfVar = new Map();
const writes = new Map();
(function walk(node) {
  if (!node || typeof node.type !== 'string') return;
  if (node.type === 'VariableDeclarator' && node.id && node.id.name && node.init && node.init.type === 'CallExpression') {
    const a = node.init.arguments && node.init.arguments[0];
    if (a && a.type === 'Literal' && typeof a.value === 'string') idOfVar.set(node.id.name, a.value);
  }
  if (node.type === 'AssignmentExpression' && node.left && node.left.type === 'MemberExpression' && node.left.property &&
      (node.left.property.name === 'textContent' || node.left.property.name === 'innerHTML')) {
    const obj = node.left.object;
    let id = null;
    if (obj.type === 'CallExpression' && obj.arguments && obj.arguments[0] && obj.arguments[0].type === 'Literal') id = obj.arguments[0].value;
    else if (obj.type === 'Identifier' && idOfVar.has(obj.name)) id = idOfVar.get(obj.name);
    if (id && !live.has(id) && !silent.has(id)) {
      const rhs = node.right;
      let text = null;
      if (rhs && rhs.type === 'CallExpression' && rhs.callee && rhs.callee.name === 'T' && rhs.arguments[0] && rhs.arguments[0].type === 'Literal') text = rhs.arguments[0].value;
      else if (rhs && rhs.type === 'Literal' && typeof rhs.value === 'string') text = rhs.value;
      if (text && ANSWER.test(text)) { if (!writes.has(id)) writes.set(id, new Set()); writes.get(id).add(text); }
    }
  }
  for (const k of Object.keys(node)) {
    const v = node[k];
    if (Array.isArray(v)) for (const c of v) walk(c);
    else if (v && typeof v.type === 'string') walk(v);
  }
})(ast);

const rows = [...writes.entries()].map(([id, s]) => ({ id, texts: [...s] })).sort((a, b) => b.texts.length - a.texts.length);
console.log('check-unannounced-answers: ' + bundle);
console.log('  lines read as live: ' + live.size + ' (markup ' + howMany('markup') + ', script-built markup ' + howMany('script (built markup)') + ', script by id ' + howMany('script (by id)') + ', script by variable ' + howMany('script (by variable)') + ')');
const silentFromMarkup = [...silent.values()].filter((h) => h === 'markup').length;
console.log('  lines marked silent: ' + silent.size + ' (markup ' + silentFromMarkup + ', the rest in script-built markup or set by script; the silent-line scan\'s own queue is smaller because it reads the page\'s markup, not templates)');
console.log('  lines with no live region that an answer is written into: ' + rows.length);
for (const r of rows) console.log('    ' + r.id.padEnd(22) + ' ' + r.texts.slice(0, 2).map((t) => JSON.stringify(t.slice(0, 70))).join(' | '));
console.log('  Caveat: this is a list of questions, not a verdict, and the list is only as good as the live set. It cannot see');
console.log('  a role set through a name it cannot resolve to an id, a live region on an ancestor (a live container announces');
console.log('  changes to its children, so a write into a child of one is announced), an element built with no id, or text set');
console.log('  by anything other than `X.textContent = ...` / `X.innerHTML = ...` with a literal or a T() sentence - a helper,');
console.log('  insertAdjacentHTML or appendChild is invisible here. A line it lists may be an empty state or a standing hint,');
console.log('  which is a state, not an answer, and does not need to be announced.');
