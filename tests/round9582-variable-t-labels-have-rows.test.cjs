/* Round 9582: T() also gets a variable. A panel assigns a sentence to a local ("state = 'Scan ready.'") and
   translates it at paint time with T(state), so the sentence is a real label a person reads but never appears as
   an argument inside T( - round 373's quoted-argument scan cannot see it, and 10 of them read English on a Hindi
   or Gujarati screen.

   This guard follows the producer: for every T(variable) call it finds the enclosing function, reads every
   assignment to that variable inside that function, and requires a row for each string that is a sentence. Two
   kinds of string are not sentences and are skipped: a bare placeholder ("{n}"), which is meant to stay as it is,
   and a fragment that starts or ends with a space (" dBFS"), which is glued onto a number rather than read alone.

   Nothing is copied from the code, so a new assignment in any panel is caught without editing this file.

   Pass an index.html path as argv[2] to scan another revision (used to prove this fails on the previous main). */
const fs = require("fs");
const path = require("path");

const file = process.argv[2] ? path.resolve(process.argv[2]) : null;
const src = file ? fs.readFileSync(file, "utf8") : require('./page-source.cjs')();

const dec = (x) => x.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));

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
if (keys.size < 10000) throw new Error("Round 9582: only " + keys.size + " translation keys read from " + file + " - the scan is not reading the file it thinks it is");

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

// Function bodies, so a variable's assignments can be read inside the one function that uses it.
const spans = [];
for (const m of src.matchAll(/function\b[^{;]*\{/g)) {
  let i = src.indexOf("{", m.index);
  let depth = 0;
  let quote = null;
  for (let j = i; j < src.length; j += 1) {
    const c = src[j];
    if (quote) {
      if (c === "\\") { j += 1; continue; }
      if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") { quote = c; continue; }
    if (c === "{") depth += 1;
    else if (c === "}") { depth -= 1; if (depth === 0) { spans.push([m.index, j]); break; } }
  }
}
if (spans.length < 5000) throw new Error("Round 9582: only " + spans.length + " function bodies found in " + file + " - the scan is not reading the file it thinks it is");

const enclosing = (pos) => {
  let best = null;
  for (const [a, b] of spans) if (a < pos && pos < b && (!best || a > best[0])) best = [a, b];
  return best;
};

const STR = /"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'/g;
const isLabel = (s) => {
  if (!/[A-Za-z]/.test(s)) return false;
  if (/^\{\w+\}$/.test(s)) return false; // a bare placeholder, meant to stay
  if (/^\s|\s$/.test(s)) return false; // a fragment glued onto a number
  return /^[A-Z{]/.test(s) || s.includes(" ");
};

let sites = 0;
const missing = [];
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
  const arg = src.slice(m.index + m[0].length, j).trim();
  if (!/^[A-Za-z_$][\w$]*$/.test(arg)) continue;
  sites += 1;
  const env = enclosing(m.index);
  if (!env) continue;
  const body = src.slice(env[0], env[1]);
  const assign = new RegExp("(?:^|[^\\w$.])" + arg + "\\s*=(?!=)", "g");
  for (const a of body.matchAll(assign)) {
    const start = a.index + a[0].length;
    // The assignment's own expression: up to the end of the statement. These panels are often one long line, so
    // stopping at the newline alone would swallow every later literal on the line, including element ids.
    let stop = body.indexOf("\n", start);
    if (stop < 0) stop = body.length;
    const semi = body.indexOf(";", start);
    if (semi >= 0 && semi < stop) stop = semi;
    const stmt = body.slice(start, stop);
    for (const s of stmt.matchAll(STR)) {
      const text = dec(s[1] !== undefined ? s[1] : s[2]);
      if (!isLabel(text)) continue;
      if (!keys.has(text)) missing.push({ line: lineOf(env[0] + a.index), name: arg, text });
    }
  }
}

if (sites < 150) throw new Error("Round 9582: only " + sites + " T(variable) calls found in " + file + " - the scan is not reading the file it thinks it is");

if (missing.length) {
  const seen = new Set();
  const lines = [missing.length + " string(s) are assigned to a variable and handed to T(), with no Hindi or Gujarati row, so they read English on a translated screen:"];
  for (const m of missing) {
    const k = m.text;
    if (seen.has(k)) continue;
    seen.add(k);
    lines.push('  line ' + m.line + ' (' + m.name + '): "' + m.text + '"');
  }
  lines.push("Add a row for each in the same edit (Hindi and Gujarati), then re-run this test.");
  throw new Error("Round 9582: strings handed to T() through a variable have no translation row\n" + lines.join("\n"));
}

console.log("Round 9582: " + sites + " T(variable) calls, every sentence assigned to one of those variables has a translation row");
