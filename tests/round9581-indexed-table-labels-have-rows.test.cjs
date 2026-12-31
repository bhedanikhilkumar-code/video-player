/* Round 9581: the caption and subtitle tooling builds its control labels in tables - an array of pairs iterated
   with forEach, where the callback hands one element of the pair to T(). Round 373's scan looks for a quoted
   argument directly inside T(, so none of those labels was ever seen, and 59 of them read English on a Hindi or
   Gujarati screen.

   This guard is driven from the tables themselves: for every iterated pair table it reads the array the callback
   actually iterates, takes the element the callback hands to T(), and requires a row for it. Nothing is copied, so
   a label added to a table, or a table rewritten, is caught without editing this file.

   Round 9599: the first version read only `.forEach(function (name)` and skipped every other callback shape, so the
   tables built with `.map(function (name)` were never checked. It now reads forEach and map, and function and arrow
   callbacks. No label was missing when this widened; the guard is wider so the next table cannot slip past it.

   It also checks that the element handed to T() is a sentence, not a key. A table that passes T() an id (an
   element id, a mode word like "undo") would otherwise look like a missing translation, and the honest report is
   that the producer is wrong, not that the table needs a row for a machine name.

   Pass an index.html path as argv[2] to scan another revision (used to prove this fails on the previous main). */
const fs = require("fs");
const path = require("path");

const file = process.argv[2] ? path.resolve(process.argv[2]) : null;
const src = file ? fs.readFileSync(file, "utf8") : require('./page-source.cjs')();

const dec = (x) => x.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));

// Every shape a translation row is written in.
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
if (keys.size < 10000) throw new Error("Round 9581: only " + keys.size + " translation keys read from " + file + " - the scan is not reading the file it thinks it is");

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

const LITERAL = /^\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')\s*$/;
// forEach and map, function and arrow callbacks: every shape this file uses to walk a pair table.
const TABLE = /(\[\s*\[[\s\S]*?\]\s*\])\s*\.\s*(?:forEach|map)\s*\(\s*(?:function\s*\(\s*([A-Za-z_$][\w$]*)\s*\)|\(\s*([A-Za-z_$][\w$]*)\s*\)\s*=>|([A-Za-z_$][\w$]*)\s*=>)/g;
const isSentence = (t) => /^[A-Z{]/.test(t) || t.includes(" ");

const lines = src.split("\n");
let tables = 0;
let labels = 0;
const missing = [];
const notSentences = [];
for (let n = 0; n < lines.length; n += 1) {
  const line = lines[n];
  if (!/\.\s*(?:forEach|map)\s*\(/.test(line)) continue;
  const matches = [...line.matchAll(TABLE)];
  matches.forEach((m, i) => {
    // Only the callback's own body: up to the next table on the same line, so a second table's
    // T(name[k]) cannot be read as this one's.
    const from = m.index + m[0].length;
    const to = i + 1 < matches.length ? matches[i + 1].index : line.length;
    const body = line.slice(from, to);
    const name = m[2] || m[3] || m[4];
    if (!name) return;
    const idxs = new Set([...body.matchAll(new RegExp("(?<![\\w$.])T\\s*\\(\\s*" + name + "\\s*\\[\\s*(\\d+)\\s*\\]", "g"))].map((x) => Number(x[1])));
    if (!idxs.size) return;
    tables += 1;
    const inner = m[1].trim().slice(1, -1).trim();
    const pairs = [];
    let buf = "";
    let depth = 0;
    for (const piece of splitTop(inner, ",")) {
      buf = buf ? buf + "," + piece : piece;
      depth += (piece.match(/\[/g) || []).length - (piece.match(/\]/g) || []).length;
      if (depth === 0 && buf.trim()) { pairs.push(buf.trim()); buf = ""; }
    }
    for (const pair of pairs) {
      if (!pair.startsWith("[")) continue;
      const parts = splitTop(pair.slice(1, -1), ",");
      for (const k of idxs) {
        if (k >= parts.length) continue;
        const lit = LITERAL.exec(parts[k]);
        if (!lit) continue;
        const text = dec(lit[1].slice(1, -1));
        if (!/[A-Za-z]/.test(text)) continue;
        labels += 1;
        if (!isSentence(text)) { notSentences.push({ line: n + 1, text }); continue; }
        if (!keys.has(text)) missing.push({ line: n + 1, text });
      }
    }
  });
}

if (tables < 180) throw new Error("Round 9581: only " + tables + " iterated pair tables handing a pair element to T() found in " + file + " - the scan is not reading the file it thinks it is");
if (labels < 2800) throw new Error("Round 9581: only " + labels + " table labels read in " + file + " - the scan is not reading the file it thinks it is");

if (missing.length || notSentences.length) {
  const out = [];
  if (missing.length) {
    out.push(missing.length + " table label(s) are handed to T() and have no Hindi or Gujarati row, so they read English on a translated screen:");
    for (const m of missing) out.push('  line ' + m.line + ': "' + m.text + '"');
  }
  if (notSentences.length) {
    out.push(notSentences.length + " table element(s) handed to T() are not sentences - an id or a mode word, not something a person reads. Fix the producer rather than adding a row for a machine name:");
    for (const m of notSentences) out.push('  line ' + m.line + ': "' + m.text + '"');
  }
  out.push("Add the rows (Hindi and Gujarati) or fix the table, then re-run this test.");
  throw new Error("Round 9581: iterated table labels are not fully translated\n" + out.join("\n"));
}

console.log("Round 9581: " + tables + " iterated pair tables, " + labels + " labels handed to T(), every one a sentence with a translation row");
