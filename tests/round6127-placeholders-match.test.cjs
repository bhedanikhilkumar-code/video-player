/* Round 6127 (w2): a translated string carries the same placeholders as its English key, or the
   number never reaches the reader. A row whose Hindi drops "{n}" reads "आवाज़ %" after the replace,
   and one whose English key ends with a space but whose translation does not glues two words
   together when the app concatenates. Scanned every row before writing this: no mismatches today,
   so this is a guard, not a fix. It fails in both directions - a placeholder added to English and
   forgotten in a language, and one dropped from a language. */
const fs = require("fs");
const path = require("path");
const file = process.env.VP_TEST_HTML || null;
const src = file ? fs.readFileSync(file, "utf8") : require('./page-source.cjs')();

const rowRe = /"((?:[^"\\]|\\.){2,400})":\s*\[\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\]/g;
const dec = (s) => { try { return JSON.parse('"' + s + '"'); } catch (e) { return null; } };
const tokens = (s) => new Set((s.match(/\{[A-Za-z0-9_]+\}/g) || []));
const bad = [];
let rows = 0, withTokens = 0;
for (const m of src.matchAll(rowRe)) {
  const key = dec(m[1]), hi = dec(m[2]), gu = dec(m[3]);
  if (key === null || hi === null || gu === null) continue;
  rows++;
  const want = tokens(key);
  if (want.size) withTokens++;
  for (const [lang, txt] of [["Hindi", hi], ["Gujarati", gu]]) {
    const got = tokens(txt);
    const missing = [...want].filter((t) => !got.has(t)), extra = [...got].filter((t) => !want.has(t));
    if (missing.length || extra.length) bad.push([key, lang, "missing " + JSON.stringify(missing) + " extra " + JSON.stringify(extra), txt]);
  }
  if (key.endsWith(" ") && (!hi.endsWith(" ") || !gu.endsWith(" "))) bad.push([key, "both", "the key ends with a space, a translation does not", hi + " | " + gu]);
}
if (!rows || !withTokens) { console.error("FAIL: the scan found no rows, or no row with a placeholder"); process.exit(1); }
if (bad.length) {
  console.error("FAIL: " + bad.length + " translated rows do not carry their key's placeholders:");
  bad.forEach(([k, lang, why, txt]) => console.error(" - " + JSON.stringify(k) + " (" + lang + "): " + why + " -> " + JSON.stringify(txt)));
  process.exit(1);
}
console.log("Round 6127 placeholders: " + rows + " translation rows (" + withTokens + " with placeholders) all carry the key's own");
