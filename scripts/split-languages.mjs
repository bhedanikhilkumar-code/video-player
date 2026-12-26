// Moves two of the three languages out of the shipped bundle, at build time.
//
// Every translation in this app is an entry `"English text": ["हिंदी", "ગુજરાતી"]` inside `Object.assign(TR_MSG, {...})`
// or `window.vpTrAdd({...})`, and `T(s)` returns the English key whenever the row is missing. So a row that is not there
// is not a bug: it is English. That is the whole trick - replace the array with `null` and the default language renders
// inline with no fetch, then a pack that arrives later fills the rows back in.
//
// The packs are named in the page (`<meta name="vp-lang-hi" content="lang-hi.<hash>.js">`), so the loader and the
// service worker both read the names out of the document instead of guessing them - the pattern round 9156 used for the
// app scripts.
//
// An entry whose value is not exactly two string literals is left alone and reported: three of them in this app compute
// the Hindi side with a helper call, and guessing what to do with those would be how a translation starts lying.
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);

function acorn() {
  try { return require('acorn'); }
  catch (err) {
    throw new Error('split-languages: this worktree has no acorn parser (a devDependency). Run `npm install` here. Nothing was written.');
  }
}

const isTwoStrings = (node) => node && node.type === 'ArrayExpression' && node.elements.length === 2 &&
  node.elements.every((e) => e && e.type === 'Literal' && typeof e.value === 'string');

function blocks(ast) {
  const out = [];
  (function walk(node) {
    if (!node || typeof node.type !== 'string') return;
    if (node.type === 'CallExpression' && node.callee && node.callee.type === 'MemberExpression') {
      const prop = node.callee.property && node.callee.property.name;
      const arg = node.arguments && node.arguments[0];
      const isAssign = prop === 'assign' && node.callee.object && node.callee.object.name === 'Object' &&
        node.arguments[0] && node.arguments[0].name === 'TR_MSG' && node.arguments[1] && node.arguments[1].type === 'ObjectExpression';
      const isAdd = prop === 'vpTrAdd' && arg && arg.type === 'ObjectExpression';
      if (isAssign) out.push(node.arguments[1]);
      else if (isAdd) out.push(arg);
    }
    for (const key of Object.keys(node)) {
      const value = node[key];
      if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value === 'object' && typeof value.type === 'string') walk(value);
    }
  })(ast);
  return out;
}

// Returns the code with the deferred rows set to null, and the packs that hold what was taken out.
export function splitLanguages(code, filename = 'script') {
  const A = acorn();
  let ast = null, why = 'unknown parse error';
  for (const sourceType of ['script', 'module']) {
    try { ast = A.parse(code, { ecmaVersion: 'latest', sourceType, allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true, allowHashBang: true }); break; }
    catch (err) { ast = null; why = err.message; }
  }
  if (!ast) throw new Error('split-languages: ' + filename + ' does not parse (' + why + '). Nothing was written.');

  const packs = { hi: {}, gu: {} };
  const kept = [];
  const cuts = [];
  for (const obj of blocks(ast)) {
    for (const prop of obj.properties) {
      if (prop.type !== 'Property' || prop.computed || !prop.key || prop.key.type !== 'Literal' || typeof prop.key.value !== 'string') {
        kept.push({ file: filename, key: prop.key && prop.key.type === 'Literal' ? String(prop.key.value).slice(0, 70) : '[' + (prop.key && prop.key.type) + ']', why: 'not a plain property' });
        continue;
      }
      const key = prop.key.value;
      if (isTwoStrings(prop.value)) {
        packs.hi[key] = prop.value.elements[0].value;
        packs.gu[key] = prop.value.elements[1].value;
        cuts.push([prop.value.start, prop.value.end]);
      } else {
        kept.push({ file: filename, key: key.slice(0, 70), why: 'value is not two string literals' });
      }
    }
  }
  cuts.sort((a, b) => a[0] - b[0]);
  let out = '', at = 0;
  for (const [start, end] of cuts) {
    if (end <= at) continue;
    out += code.slice(at, start) + 'null';
    at = end;
  }
  out += code.slice(at);
  return { code: out, packs, moved: cuts.length, kept };
}

// A pack file: one assignment, no imports, safe to load with a plain <script>.
export function packSource(lang, pack) {
  const entries = Object.keys(pack).map((k) => JSON.stringify(k) + ':' + JSON.stringify(pack[k]));
  return '(window.__vpLangPacks=window.__vpLangPacks||{}).' + lang + '={' + entries.join(',') + '};\n';
}

export function packName(lang, source) {
  return 'lang-' + lang + '.' + createHash('sha1').update(source).digest('hex').slice(0, 10) + '.js';
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const fs = require('node:fs');
  const [input] = process.argv.slice(2);
  if (!input) { console.error('usage: node scripts/split-languages.mjs <file.js>'); process.exit(2); }
  const result = splitLanguages(fs.readFileSync(input, 'utf8'), input);
  const hi = packSource('hi', result.packs.hi), gu = packSource('gu', result.packs.gu);
  console.log(JSON.stringify({ moved: result.moved, kept: result.kept, hiBytes: hi.length, guBytes: gu.length, names: [packName('hi', hi), packName('gu', gu)] }, null, 1));
}
