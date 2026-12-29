/* Round 9580: T() does not only get string literals. When the app writes T(x ? "Captions on" : "Captions off")
   the two branches are real user-facing sentences, but round 373's scan looks for T("literal") and never saw
   them, so 29 of them read English on a Hindi or Gujarati screen. This check reads every conditional handed to
   T(), takes the branches that are plain literals, and requires a row for each - reporting all of them in one
   failure rather than the first.

   It is deliberately not a list of the 29: a new conditional in any file position is caught the same way. Branches
   with no letters in them are skipped - punctuation and symbols read the same in every language, the same rule
   round 373 uses.

   Pass an index.html path as argv[2] to scan another revision (used to prove this fails on the previous main). */
const fs = require("fs");
const path = require("path");

const file = process.argv[2] ? path.resolve(process.argv[2]) : null;
const src = file ? fs.readFileSync(file, "utf8") : require('./page-source.cjs')();

const dec = (x) => x.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));

// Every shape a translation row is written in: object literals (the TR_MSG literal, Object.assign(TR_MSG, {...})
// and vpTrAdd({...})) and TR_MSG["key"] = [...] bracket rows.
// Rows are written in both quoting styles in this file - an object row can be "key": [...] or 'key': [...] -
// and a scan that reads only double quotes reports rows that already exist as missing. Round 9583.
const ROW_PATTERNS = [
  /"((?:\\.|[^"\\])*)"\s*:\s*\[\s*"((?:\\.|[^"\\])*)"\s*,\s*"((?:\\.|[^"\\])*)"\s*\]/g,
  /'((?:\\.|[^'\\])*)'\s*:\s*\[\s*'((?:\\.|[^'\\])*)'\s*,\s*'((?:\\.|[^'\\])*)'\s*\]/g,
  /TR_MSG\[\s*"((?:\\.|[^"\\])*)"\s*\]\s*=\s*\[\s*"((?:\\.|[^"\\])*)"\s*,\s*"((?:\\.|[^"\\])*)"\s*\]/g,
  /TR_MSG\[\s*'((?:\\.|[^'\\])*)'\s*\]\s*=\s*\[\s*'((?:\\.|[^'\\])*)'\s*,\s*'((?:\\.|[^'\\])*)'\s*\]/g,
];
const keys = new Set();
for (const re of ROW_PATTERNS) for (const m of src.matchAll(re)) keys.add(dec(m[1]));
if (keys.size < 10000) throw new Error("Round 9580: only " + keys.size + " translation keys read from " + file + " - the scan is not reading the file it thinks it is");

const lineStarts = [0];
for (let i = 0; i < src.length; i += 1) if (src[i] === "\n") lineStarts.push(i + 1);
const lineOf = (pos) => {
  let lo = 0;
  let hi = lineStarts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (lineStarts[mid] <= pos) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
};

// Pull the argument of every T( call, string- and bracket-aware.
const calls = [];
for (const m of src.matchAll(/(?<![\w$.])T\s*\(/g)) {
  let j = m.index + m[0].length;
  let depth = 1;
  let quote = null;
  while (j < src.length && depth > 0) {
    const c = src[j];
    if (quote) {
      if (c === "\\") { j += 2; continue; }
      if (c === quote) quote = null;
      j += 1;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") { quote = c; j += 1; continue; }
    if (c === "(") depth += 1;
    else if (c === ")") { depth -= 1; if (depth === 0) break; }
    j += 1;
  }
  calls.push({ line: lineOf(m.index), arg: src.slice(m.index + m[0].length, j) });
}

// Split on a separator at nesting depth 0, ignoring separators inside strings.
function splitTop(text, sep) {
  const out = [];
  let depth = 0;
  let quote = null;
  let last = 0;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quote) {
      if (c === "\\") { i += 1; continue; }
      if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") { quote = c; continue; }
    if (c === "(" || c === "[" || c === "{") depth += 1;
    else if (c === ")" || c === "]" || c === "}") depth -= 1;
    else if (c === sep && depth === 0) { out.push(text.slice(last, i)); last = i + 1; }
  }
  out.push(text.slice(last));
  return out;
}

const LITERAL = /^\s*\(?\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')\s*\)?\s*$/;
let conditionalSites = 0;
let literalBranches = 0;
const missing = [];
for (const call of calls) {
  const parts = splitTop(call.arg.trim(), "?");
  if (parts.length !== 2) continue;
  const arms = splitTop(parts[1], ":");
  if (arms.length !== 2) continue;
  conditionalSites += 1;
  for (const arm of arms) {
    const lit = LITERAL.exec(arm);
    if (!lit) continue;
    const text = dec(lit[1].slice(1, -1));
    if (!/[A-Za-z]/.test(text)) continue; // punctuation reads the same in every language
    literalBranches += 1;
    if (!keys.has(text)) missing.push({ line: call.line, text });
  }
}

// A scan that matched nothing would pass for the wrong reason.
if (conditionalSites < 300) throw new Error("Round 9580: only " + conditionalSites + " conditional T() calls found in " + file + " - the scan is not reading the file it thinks it is");

if (missing.length) {
  const lines = [
    missing.length + " string(s) are handed to T() as a conditional branch and have no Hindi or Gujarati row, so they read English on a translated screen:",
  ];
  for (const m of missing) lines.push('  line ' + m.line + ': "' + m.text + '"');
  lines.push("Add a row for each in the same edit (Hindi and Gujarati), then re-run this test.");
  throw new Error("Round 9580: conditional T() branches without a translation row\n" + lines.join("\n"));
}

console.log("Round 9580: " + conditionalSites + " conditional T() calls, " + literalBranches + " literal branches, every one has a translation row");
