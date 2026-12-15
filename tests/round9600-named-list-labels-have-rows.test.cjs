/* Round 9600: not every table in this file is written inline at the call site. Many labels come from a named list
   declared elsewhere - NAMES, names, labels, TIPS, LOOKS, PALS534, POS, FONTS359, SUB_SIZES - and handed to T()
   as T(NAME[i]) or T(NAME[i][1]). Round 373 sees only a quoted argument inside T(, and round 9581 reads inline
   arrays only, so a sentence added to one of those lists would render English on a Hindi or Gujarati screen with
   no guard noticing.

   This guard reads those lists, but only where it can prove which binding a call site means. For each call site
   T(NAME[...]) it walks outward from the enclosing function to the top of the script and takes the first scope
   that declares NAME exactly once. A scope that declares it twice is ambiguous - the call could mean either - and
   the site is left alone rather than guessed at. The same goes for a name that is a parameter, a property or a
   loop variable: there is no list to read, so there is nothing to check. Those sites are outside this guard's
   reach, not on an exception list; the floor below fails loudly if its reach ever shrinks.

   Which element of a pair the callback hands to T() matters, and this file needs it: LOOKS holds
   ["vivid", "Vivid", "saturate(1.55) contrast(1.08)"], so T(LOOKS[i][1]) is the label and T(LOOKS[i][2]) would be
   a css filter. The guard reads the element index from the call and checks only that column. A pair table read
   with a variable index cannot be resolved and is left alone for the same reason as an ambiguous name.

   Pass an index.html path as argv[2] to scan another revision. */
const fs = require("fs");
const path = require("path");

const file = process.argv[2] ? path.resolve(process.argv[2]) : null;
const src = file ? fs.readFileSync(file, "utf8") : require('./page-source.cjs')();

const dec = (x) => x.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));

// Every shape a translation row is written in, both quoting styles. Round 9583.
const ROW_PATTERNS = [
  /"((?:\\.|[^"\\])*)"\s*:\s*\[\s*"((?:\\.|[^"\\])*)"\s*,\s*"((?:\\.|[^"\\])*)"\s*\]/g,
  /'((?:\\.|[^'\\])*)'\s*:\s*\[\s*'((?:\\.|[^'\\])*)'\s*,\s*'((?:\\.|[^'\\])*)'\s*\]/g,
  /TR_MSG\[\s*"((?:\\.|[^"\\])*)"\s*\]\s*=\s*\[\s*"((?:\\.|[^"\\])*)"\s*,\s*"((?:\\.|[^"\\])*)"\s*\]/g,
  /TR_MSG\[\s*'((?:\\.|[^'\\])*)'\s*\]\s*=\s*\[\s*'((?:\\.|[^'\\])*)'\s*,\s*'((?:\\.|[^'\\])*)'\s*\]/g,
];
const keys = new Set();
for (const re of ROW_PATTERNS) for (const m of src.matchAll(re)) keys.add(dec(m[1]));
if (keys.size < 10000) throw new Error("Round 9600: only " + keys.size + " translation keys read from " + file + " - the scan is not reading the file it thinks it is");

// Function body spans, in one pass: a brace stack, and the set of positions where a function body opens.
const FUNC_OPEN = /function\s*[A-Za-z_$\w]*\s*\([^)]*\)\s*\{/g;
const funcBodyStarts = new Set();
for (const m of src.matchAll(FUNC_OPEN)) funcBodyStarts.add(m.index + m[0].length - 1);
const funcs = [];
const stack = [];
let quote = null;
for (let i = 0; i < src.length; i += 1) {
  const c = src[i];
  if (quote) {
    if (c === "\\") { i += 1; continue; }
    if (c === quote) quote = null;
    continue;
  }
  if (c === '"' || c === "'" || c === "`") { quote = c; continue; }
  if (c === "{") { stack.push([i, funcBodyStarts.has(i)]); continue; }
  if (c === "}") {
    const top = stack.pop();
    if (top && top[1]) funcs.push([top[0], i]);
  }
}
funcs.sort((a, b) => a[0] - b[0]);
if (funcs.length < 1000) throw new Error("Round 9600: only " + funcs.length + " function bodies found in " + file + " - the brace scan is not reading the file it thinks it is");

function scopeChain(pos) {
  const inside = funcs.filter(([b, e]) => b <= pos && pos <= e).sort((a, b) => b[0] - a[0]);
  return inside;
}

const DECL = /(?:var|let|const)\s+([A-Za-z_$][\w$]*)\s*=\s*\[/g;
const decls = new Map();
for (const m of src.matchAll(DECL)) {
  if (!decls.has(m[1])) decls.set(m[1], []);
  decls.get(m[1]).push(m.index);
}

function arrayBodyAt(open) {
  let depth = 0;
  let q = null;
  for (let i = open; i < src.length; i += 1) {
    const c = src[i];
    if (q) {
      if (c === "\\") { i += 1; continue; }
      if (c === q) q = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") { q = c; continue; }
    if (c === "[") depth += 1;
    else if (c === "]") {
      depth -= 1;
      if (depth === 0) return src.slice(open, i + 1);
    }
  }
  return null;
}

function splitTop(text, sep) {
  const out = [];
  let depth = 0;
  let q = null;
  let last = 0;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (q) {
      if (c === "\\") { i += 1; continue; }
      if (c === q) q = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") { q = c; continue; }
    if (c === "(" || c === "[" || c === "{") depth += 1;
    else if (c === ")" || c === "]" || c === "}") depth -= 1;
    else if (c === sep && depth === 0) { out.push(text.slice(last, i)); last = i + 1; }
  }
  out.push(text.slice(last));
  return out;
}

// Line number of an offset, without rescanning the file for every call site.
const lineStarts = [0];
for (let i = 0; i < src.length; i += 1) if (src[i] === "\n") lineStarts.push(i + 1);
function lineOf(pos) {
  let lo = 0;
  let hi = lineStarts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (lineStarts[mid] <= pos) lo = mid; else hi = mid - 1;
  }
  return lo + 1;
}

const LITERAL = /^\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')\s*$/;
const isSentence = (t) => /^[A-Z{]/.test(t) || t.includes(" ");

// T(NAME[ ... ]) and T(NAME[ ... ][k]); the element index is read when it is a literal.
const CALL = /(?<![\w$.])T\s*\(\s*([A-Za-z_$][\w$]*)\s*\[[^\]]*\]\s*(?:\[\s*(\d+)\s*\])?/g;

let checked = 0;
let labels = 0;
const outOfReach = [];
const missing = [];
for (const m of src.matchAll(CALL)) {
  const name = m[1];
  const pos = m.index;
  const chain = scopeChain(pos);
  const regions = [];
  for (let i = 0; i < chain.length; i += 1) regions.push([chain[i], i > 0 ? chain[i - 1] : null]);
  regions.push([[0, src.length], chain.length ? chain[chain.length - 1] : null]);

  let decl = null;
  let ambiguous = false;
  for (const [[b, e], inner] of regions) {
    const found = (decls.get(name) || []).filter((d) => d >= b && d <= e && !(inner && d >= inner[0] && d <= inner[1]));
    if (found.length > 1) { ambiguous = true; break; }
    if (found.length === 1) { decl = found[0]; break; }
  }
  const line = lineOf(pos);
  if (decl === null) { outOfReach.push({ line, name, why: ambiguous ? "declared twice in one scope" : "no list in scope" }); continue; }

  const open = src.indexOf("[", decl);
  const body = arrayBodyAt(open);
  if (!body) { outOfReach.push({ line, name, why: "no array literal" }); continue; }
  const elems = splitTop(body.trim().slice(1, -1), ",").filter((x) => x.trim());
  const isPairs = elems.length > 0 && elems.every((x) => x.trim().startsWith("["));
  let texts;
  if (isPairs) {
    if (m[2] === undefined) { outOfReach.push({ line, name, why: "pair table read with a variable index" }); continue; }
    const k = Number(m[2]);
    texts = [];
    for (const el of elems) {
      const parts = splitTop(el.trim().slice(1, -1), ",");
      if (k >= parts.length) continue;
      const lit = LITERAL.exec(parts[k]);
      if (lit) texts.push(dec(lit[1].slice(1, -1)));
    }
  } else {
    texts = [];
    for (const el of elems) {
      const lit = LITERAL.exec(el.trim());
      if (lit) texts.push(dec(lit[1].slice(1, -1)));
    }
  }
  checked += 1;
  for (const t of texts) {
    if (!/[A-Za-z]/.test(t)) continue;
    if (!isSentence(t)) continue;
    labels += 1;
    if (!keys.has(t)) missing.push({ line, name, text: t });
  }
}

if (checked < 200) throw new Error("Round 9600: only " + checked + " call sites resolved to a named list in " + file + " - the scope walk is not resolving the lists it used to, and a guard that checks nothing passes everything");
if (labels < 80) throw new Error("Round 9600: only " + labels + " labels read from named lists in " + file + " - the scan is not reading the lists it thinks it is");

if (missing.length) {
  const out = [];
  out.push(missing.length + " label(s) handed to T() from a named list have no Hindi or Gujarati row, so they read English on a translated screen:");
  for (const x of missing) out.push('  line ' + x.line + ' (' + x.name + '): "' + x.text + '"');
  out.push("Add the rows (Hindi and Gujarati) or fix the list, then re-run this test.");
  throw new Error("Round 9600: named-list labels are not fully translated\n" + out.join("\n"));
}

console.log("Round 9600: " + checked + " call sites resolved to a named list, " + labels + " labels handed to T(), every one with a translation row (" + outOfReach.length + " sites outside this guard's reach: a name with no list in scope, a name declared twice, or a pair table read with a variable index)");
