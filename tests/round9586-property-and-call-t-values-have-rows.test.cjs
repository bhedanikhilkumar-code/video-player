/* Round 9586: the property and call families of the T() hole.

   Property: a panel writes T(el.dataset.ws) and the words live in a data-ws attribute in the markup, or in a
   `el.dataset.ws = "..."` assignment. Nothing at the call site shows the string, so no scan of T() call sites can
   see it - the WAV sample inspector's description read English in Hindi and Gujarati for that reason.

   Call: T(pick()) takes whatever the function returns. That is fine while the function returns a state word or an
   element id, and wrong the moment it returns a sentence nobody translated, so the same check reads the functions
   handed to T() and requires a row for any sentence they can return.

   Both sections read translation rows in all four shapes (the file writes them with double and single quotes), so a
   row written either way counts. Values that are built at runtime (a concatenation with '+') and values that are
   not sentences (an id, a lowercase state word) are skipped by construction, not by an exception list.

   Pass an index.html path as argv[2] to scan another revision. */
const fs = require("fs");
const path = require("path");

const file = process.argv[2] ? path.resolve(process.argv[2]) : null;
const src = file ? fs.readFileSync(file, "utf8") : require('./page-source.cjs')();

const dec = (x) => x.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));

const ROW_PATTERNS = [
  { shape: "object", re: /"((?:\\.|[^"\\])*)"\s*:\s*\[\s*"((?:\\.|[^"\\])*)"\s*,\s*"((?:\\.|[^"\\])*)"\s*\]/g },
  { shape: "object", re: /'((?:\\.|[^'\\])*)'\s*:\s*\[\s*'((?:\\.|[^'\\])*)'\s*,\s*'((?:\\.|[^'\\])*)'\s*\]/g },
  { shape: "bracket", re: /TR_MSG\[\s*"((?:\\.|[^"\\])*)"\s*\]\s*=\s*\[\s*"((?:\\.|[^"\\])*)"\s*,\s*"((?:\\.|[^"\\])*)"\s*\]/g },
  { shape: "bracket", re: /TR_MSG\[\s*'((?:\\.|[^'\\])*)'\s*\]\s*=\s*\[\s*'((?:\\.|[^'\\])*)'\s*,\s*'((?:\\.|[^'\\])*)'\s*\]/g },
];
const keys = new Set();
let rowCount = 0;
for (const { re } of ROW_PATTERNS) for (const m of src.matchAll(re)) { keys.add(dec(m[1])); rowCount += 1; }
if (keys.size < 10000) throw new Error("Round 9586: only " + keys.size + " translation keys read from " + file + " - the scan is not reading the file it thinks it is");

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

// A string a person reads: starts with a capital or a placeholder, or holds a space, and is not a built string.
const isSentence = (t) => {
  if (!/[A-Za-z]/.test(t)) return false;
  if (t.includes("+") || t.includes("\\'")) return false;
  if (/^\{\w+\}$/.test(t)) return false;
  if (/^\s|\s$/.test(t)) return false;
  return /^[A-Z{]/.test(t) || t.includes(" ");
};

// ---- property family: T(x.dataset.prop) reads data-prop="..." in markup and .dataset.prop = "..." in scripts.
const datasetProps = new Set();
for (const m of src.matchAll(/(?<![\w$.])T\s*\(\s*[A-Za-z_$][\w$]*\.dataset\.([A-Za-z_$][\w$]*)/g)) datasetProps.add(m[1]);
if (datasetProps.size < 20) throw new Error("Round 9586: only " + datasetProps.size + " dataset properties handed to T() in " + file + " - the scan is not reading the file it thinks it is");

const missing = [];
const seen = new Set();
const note = (value, pos, where) => {
  const text = dec(value);
  if (!isSentence(text)) return;
  if (keys.has(text)) return;
  const k = text + "\u0000" + where;
  if (seen.has(k)) return;
  seen.add(k);
  missing.push({ line: lineOf(pos), where, text });
};
for (const m of src.matchAll(/data-([a-z0-9-]+)="([^"]*)"/g)) {
  const prop = m[1].replace(/-([a-z])/g, (_, c) => c.toUpperCase());
  if (datasetProps.has(prop) || datasetProps.has(m[1])) note(m[2], m.index, "data-" + m[1]);
}
for (const m of src.matchAll(/\.dataset\.([A-Za-z_$][\w$]*)\s*=\s*"((?:[^"\\]|\\.)*)"/g)) {
  if (datasetProps.has(m[1])) note(m[2], m.index, "dataset." + m[1]);
}

// ---- call family: T(fn()) takes whatever fn returns, so any sentence it can return needs a row.
const callNames = new Set();
for (const m of src.matchAll(/(?<![\w$.])T\s*\(\s*([A-Za-z_$][\w$]*)\s*\(/g)) callNames.add(m[1]);
let callsChecked = 0;
for (const name of callNames) {
  const def = new RegExp("function\\s+" + name + "\\s*\\(").exec(src);
  if (!def) continue;
  callsChecked += 1;
  let i = src.indexOf("{", def.index + def[0].length);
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
    else if (c === "}") { depth -= 1; if (depth === 0) { i = j; break; } }
  }
  const body = src.slice(src.indexOf("{", def.index), i);
  for (const m of body.matchAll(/"((?:[^"\\]|\\.){2,})"|'((?:[^'\\]|\\.){2,})'/g)) {
    const text = dec(m[1] !== undefined ? m[1] : m[2]);
    if (!isSentence(text)) continue;
    if (keys.has(text)) continue;
    const k = text + "\u0000call:" + name;
    if (seen.has(k)) continue;
    seen.add(k);
    missing.push({ line: lineOf(def.index), where: name + "()", text });
  }
}

if (callsChecked < 5) throw new Error("Round 9586: only " + callsChecked + " of the functions handed to T() were found in " + file + " - the scan is not reading the file it thinks it is");

if (missing.length) {
  const lines = [missing.length + " string(s) reach T() from a dataset value or a function's return and have no Hindi or Gujarati row:"];
  for (const m of missing) lines.push('  line ' + m.line + ' (' + m.where + '): "' + m.text + '"');
  lines.push("Add a row for each (Hindi and Gujarati), then re-run this test.");
  throw new Error("Round 9586: values handed to T() from a property or a call have no translation row\n" + lines.join("\n"));
}

console.log("Round 9586: " + datasetProps.size + " dataset properties and " + callsChecked + " functions feed T(); every sentence they can hand it has a translation row");
