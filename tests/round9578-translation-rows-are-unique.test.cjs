/* Round 9578: one translation key, one wording. T() looks a key up in TR_MSG, so when the same
   English key is written twice with different Hindi or Gujarati, the later row silently wins and
   the earlier wording is dead text - and nobody can tell which one a screen shows by reading the
   file. Round 373's duplicate guard only looked at object-literal rows that sit on their own line,
   so it was blind to two shapes: TR_MSG["key"] = [...] bracket rows, and rows written several to a
   line inside one Object.assign. This scan reads all four shapes a row is written in - the TR_MSG
   literal, every Object.assign(TR_MSG, {...}), every vpTrAdd({...}), and every TR_MSG["key"] = [...]
   bracket row - and names every conflicting key in one failure.

   Two keys conflict only in Gujarati spelling, where the file's own majority decides rather than
   line order: "મિનિ" is the app's word (108 rows against 26 for "મીની"), and the app's "your"
   strings use "તમારા" (95 rows against 53 for "પોતાના"). Those two survivors are named below so a
   later cleanup cannot quietly flip them back.

   Pass an index.html path as argv[2] to scan a different revision (used to prove this fails on an
   older one). */
const fs = require("fs");
const path = require("path");

const file = process.argv[2] ? path.resolve(process.argv[2]) : null;
const src = file ? fs.readFileSync(file, "utf8") : require('./page-source.cjs')();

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

const dec = (x) => x.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));

// A row is always a key with a two-string value: Hindi first, Gujarati second. The file writes rows in both
// quoting styles - an object row is "key": [...] or 'key': [...], and a bracket row is TR_MSG["key"] = [...] or
// TR_MSG['key'] = [...] - so all four are read here. Round 9583: reading only the double-quoted ones is how two
// rounds of this lane added rows that already existed in the other style, with different words, later in the file.
const ROW_PATTERNS = [
  { shape: "object", re: /"((?:\\.|[^"\\])*)"\s*:\s*\[\s*"((?:\\.|[^"\\])*)"\s*,\s*"((?:\\.|[^"\\])*)"\s*\]/g },
  { shape: "object", re: /'((?:\\.|[^'\\])*)'\s*:\s*\[\s*'((?:\\.|[^'\\])*)'\s*,\s*'((?:\\.|[^'\\])*)'\s*\]/g },
  { shape: "bracket", re: /TR_MSG\[\s*"((?:\\.|[^"\\])*)"\s*\]\s*=\s*\[\s*"((?:\\.|[^"\\])*)"\s*,\s*"((?:\\.|[^"\\])*)"\s*\]/g },
  { shape: "bracket", re: /TR_MSG\[\s*'((?:\\.|[^'\\])*)'\s*\]\s*=\s*\[\s*'((?:\\.|[^'\\])*)'\s*,\s*'((?:\\.|[^'\\])*)'\s*\]/g },
];

const rows = new Map();
let rowCount = 0;
const add = (m, shape) => {
  rowCount += 1;
  const key = dec(m[1]);
  if (!rows.has(key)) rows.set(key, []);
  rows.get(key).push({ hi: dec(m[2]), gu: dec(m[3]), line: lineOf(m.index), shape });
};
for (const { re, shape } of ROW_PATTERNS) for (const m of src.matchAll(re)) add(m, shape);

// A scan that matched nothing would report a clean file for the wrong reason.
if (rowCount < 12000) throw new Error("Round 9578: only " + rowCount + " translation rows found in " + file + " - the scan is not reading the file it thinks it is");

const conflicts = [];
for (const [key, entries] of rows) {
  const wordings = new Set(entries.map((r) => r.hi + "\u0000" + r.gu));
  if (wordings.size > 1) conflicts.push({ key, entries });
}

// Named rulings: the survivor of each of these two keys must use the app's own spelling.
const RULED = {
  "Search stays above the mini player": "\u0aae\u0abf\u0aa8\u0abf", // મિનિ
  "Search in your own words": "\u0aa4\u0aae\u0abe\u0ab0\u0abe", // તમારા
};
const rulingProblems = [];
for (const [key, word] of Object.entries(RULED)) {
  const entries = rows.get(key);
  if (!entries) {
    rulingProblems.push('missing row for "' + key + '"');
    continue;
  }
  if (!entries.some((r) => r.gu.includes(word))) rulingProblems.push('"' + key + '" has no row using ' + word);
}

if (conflicts.length || rulingProblems.length) {
  const lines = [];
  if (conflicts.length) {
    lines.push(conflicts.length + " translation key(s) are written more than once with different words, so the later row wins silently:");
    for (const { key, entries } of conflicts.sort((a, b) => a.entries[0].line - b.entries[0].line)) {
      lines.push('  "' + key + '"');
      for (const r of entries) lines.push("    line " + r.line + " (" + r.shape + ")  hi: " + r.hi + "  |  gu: " + r.gu);
    }
    lines.push("Keep the wording the rest of the file uses (shorter if they tie), delete the other rows, and re-run this test.");
  }
  for (const p of rulingProblems) lines.push("ruling not honoured: " + p);
  throw new Error("Round 9578: translation rows are not unique\n" + lines.join("\n"));
}

console.log("Round 9578: " + rowCount + " translation rows across four shapes; every one of the " + rows.size + " keys has a single wording");
