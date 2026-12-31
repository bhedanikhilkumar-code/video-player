// Rewrites the app's style-creation sites into one shared pool. A site is rewritten only when it is exactly:
//   var X = document.createElement("style"); X.textContent = <css>; <target>.appendChild(X);
// with no other reference to X anywhere in the enclosing function. Everything else is reported and left alone.
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire('/downloads/vp/package.json');
const acorn = require('acorn');

const file = process.argv[2];
const src = fs.readFileSync(file, 'utf8');
const ast = acorn.parse(src, { ecmaVersion: 2022, locations: false, allowHashBang: true });

const bodies = [];
function walk(node, parent) {
  if (!node || typeof node.type !== 'string') return;
  if (node.type === 'FunctionDeclaration' || node.type === 'FunctionExpression' || node.type === 'ArrowFunctionExpression') {
    if (node.body && node.body.type === 'BlockStatement') bodies.push(node.body);
  }
  if (node.type === 'Program') bodies.push(node);
  for (const k of Object.keys(node)) {
    const v = node[k];
    if (Array.isArray(v)) v.forEach((c) => walk(c, node));
    else if (v && typeof v === 'object' && typeof v.type === 'string') walk(v, node);
  }
}
walk(ast, null);

const isStyleCreate = (st) => st && st.type === 'VariableDeclaration' && st.declarations.length === 1 &&
  st.declarations[0].id && st.declarations[0].id.type === 'Identifier' && st.declarations[0].init &&
  st.declarations[0].init.type === 'CallExpression' &&
  st.declarations[0].init.callee.type === 'MemberExpression' &&
  st.declarations[0].init.callee.object.name === 'document' &&
  st.declarations[0].init.callee.property.name === 'createElement' &&
  st.declarations[0].init.arguments.length === 1 && st.declarations[0].init.arguments[0].value === 'style';

const mentions = (node, name) => {
  let n = 0;
  (function w(x) {
    if (!x || typeof x.type !== 'string') return;
    if (x.type === 'Identifier' && x.name === name) n++;
    for (const k of Object.keys(x)) {
      const v = x[k];
      if (Array.isArray(v)) v.forEach(w);
      else if (v && typeof v === 'object' && typeof v.type === 'string') w(v);
    }
  })(node);
  return n;
};

const edits = [];
const skipped = [];
const seen = new Set();
for (const body of bodies) {
  const sts = body.body || body.body;
  for (let i = 0; i < sts.length; i++) {
    const st = sts[i];
    if (!isStyleCreate(st)) continue;
    const name = st.declarations[0].id.name;
    if (seen.has(st.start)) continue;
    let setSt = null, appSt = null, j = i + 1;
    while (j < sts.length && j <= i + 4 && !appSt) {
      const s = sts[j];
      if (s.type === 'ExpressionStatement' && s.expression.type === 'AssignmentExpression' && !setSt) {
        const L = s.expression.left;
        if (L.type === 'MemberExpression' && L.object.type === 'Identifier' && L.object.name === name &&
            L.property && (L.property.name === 'textContent' || L.property.name === 'innerHTML') && s.expression.operator === '=') setSt = s;
      } else if (s.type === 'ExpressionStatement' && s.expression.type === 'CallExpression') {
        const C = s.expression.callee;
        if (C.type === 'MemberExpression' && C.property && ['appendChild', 'append', 'insertBefore'].includes(C.property.name) &&
            s.expression.arguments.some((a) => a.type === 'Identifier' && a.name === name)) appSt = s;
      }
      j++;
    }
    if (!setSt || !appSt) { skipped.push({ at: st.start, why: 'no textContent+append pair', name }); continue; }
    const start = st.start, end = appSt.end;
    // how many times the variable is mentioned in the enclosing function, minus the ones inside the matched run
    const total = mentions(body, name);
    const inRun = mentions({ type: 'BlockStatement', body: [st, setSt, appSt] }, name);
    if (total !== inRun) { skipped.push({ at: st.start, why: 'variable used elsewhere (' + total + ' vs ' + inRun + ')', name }); continue; }
    const css = src.slice(setSt.expression.right.start, setSt.expression.right.end);
    edits.push({ start, end, text: '__vpAddStyle(' + css + ');' });
    seen.add(st.start);
  }
}

edits.sort((a, b) => b.start - a.start);
let out = src;
for (const e of edits) out = out.slice(0, e.start) + e.text + out.slice(e.end);
fs.writeFileSync(process.argv[3] || file, out);
console.log('rewritten ' + edits.length + ' site(s), left alone ' + skipped.length);
const byWhy = {};
for (const s of skipped) byWhy[s.why.replace(/\(.*/, '')] = (byWhy[s.why.replace(/\(.*/, '')] || 0) + 1;
console.log('left alone: ' + JSON.stringify(byWhy));
