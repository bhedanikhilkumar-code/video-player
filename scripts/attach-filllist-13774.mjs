// Round 13774 (w15): fillList builds its rows into a fragment and gives the list one insertion.
// It rewrites exactly one call - `items.forEach(...)` inside fillList - and refuses if the shape is not what it expects.
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire('/downloads/vp/package.json');
const acorn = require('acorn');
const file = process.argv[2], out = process.argv[3] || file;
const src = fs.readFileSync(file, 'utf8');
const ast = acorn.parse(src, { ecmaVersion: 2022 });

function find(node, pred, hit) {
  if (!node || typeof node.type !== 'string') return;
  if (pred(node)) hit.push(node);
  for (const k of Object.keys(node)) {
    const v = node[k];
    if (Array.isArray(v)) v.forEach((c) => find(c, pred, hit));
    else if (v && typeof v === 'object' && typeof v.type === 'string') find(v, pred, hit);
  }
}
const fns = [];
find(ast, (n) => n.type === 'FunctionDeclaration' && n.id && n.id.name === 'fillList', fns);
if (fns.length !== 1) { console.log('REFUSED: found ' + fns.length + ' fillList declaration(s)'); process.exit(1); }
const fn = fns[0];
const fors = [];
find(fn, (n) => n.type === 'ExpressionStatement' && n.expression.type === 'CallExpression' &&
  n.expression.callee.type === 'MemberExpression' && n.expression.callee.object.type === 'Identifier' &&
  n.expression.callee.object.name === 'items' && n.expression.callee.property.name === 'forEach', fors);
if (fors.length !== 1) { console.log('REFUSED: found ' + fors.length + ' items.forEach in fillList'); process.exit(1); }
const stmt = fors[0];
const appends = [];
find(stmt, (n) => n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.property.name === 'appendChild' &&
  n.callee.object.type === 'Identifier' && n.callee.object.name === 'ul' && n.arguments.length === 1 &&
  n.arguments[0].type === 'CallExpression' && n.arguments[0].callee.type === 'Identifier' && n.arguments[0].callee.name === 'buildItem', appends);
if (appends.length !== 1) { console.log('REFUSED: found ' + appends.length + ' ul.appendChild(buildItem(...)) in the forEach'); process.exit(1); }
const call = appends[0];
const indent = src.slice(src.lastIndexOf('\n', stmt.start) + 1, stmt.start);
const edits = [
  { at: stmt.start, text: 'var vpRowFrag13774 = document.createDocumentFragment();\n' + indent },
  { at: call.callee.object.start, end: call.callee.object.end, text: 'vpRowFrag13774' },
  { at: stmt.end, text: '\n' + indent + 'ul.appendChild(vpRowFrag13774);' }
];
edits.sort((a, b) => b.at - a.at);
let res = src;
for (const e of edits) res = res.slice(0, e.at) + e.text + res.slice(e.end === undefined ? e.at : e.end);
fs.writeFileSync(out, res);
console.log('rewrote fillList: rows go into a fragment, the list takes one insertion');
