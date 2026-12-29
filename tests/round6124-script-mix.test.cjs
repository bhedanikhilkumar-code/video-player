/* Round 6124 (w2): the two columns of a translation row are written in two different scripts, and a
   character from the wrong one slips in silently - it looks almost right and renders with a broken
   join or a font fallback. "Chapters restored" in Hindi carried a Gujarati virama (U+0ACD) between
   two Devanagari letters, so the word read as a mangled "चैप्टर" for every Hindi reader. The scan
   below checks both directions. One row is exempt on purpose: the language-switch line names each
   language in its own script ("English, हिंदी और ગુજરાતી"), so it is meant to mix. */
const fs = require("fs");
const path = require("path");
const file = process.env.VP_TEST_HTML || null;
const src = file ? fs.readFileSync(file, "utf8") : require('./page-source.cjs')();

const DEV = /[\u0900-\u097F]/;
const GUJ = /[\u0A80-\u0AFF]/;
const ALLOW_PREFIX = "Use the language button to switch between English";

const rowRe = /"((?:[^"\\]|\\.){2,400})":\s*\[\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\]/g;
const dec = (s) => { try { return JSON.parse('"' + s + '"'); } catch (e) { return null; } };
const bad = [];
let rows = 0;
for (const m of src.matchAll(rowRe)) {
  const key = dec(m[1]), hi = dec(m[2]), gu = dec(m[3]);
  if (key === null || hi === null || gu === null) continue;
  if (key.startsWith(ALLOW_PREFIX)) continue;
  rows++;
  if (GUJ.test(hi)) bad.push([key, "Hindi column has a Gujarati character", hi]);
  if (DEV.test(gu)) bad.push([key, "Gujarati column has a Devanagari character", gu]);
}
if (!rows) { console.error("FAIL: no translation rows found, the scan is broken"); process.exit(1); }
if (bad.length) {
  console.error("FAIL: " + bad.length + " rows mix the two scripts:");
  bad.forEach(([k, why, txt]) => console.error(" - " + JSON.stringify(k) + ": " + why + " (" + JSON.stringify(txt) + ")"));
  process.exit(1);
}
console.log("Round 6124 script mix: " + rows + " translation rows, no row mixes Devanagari and Gujarati");
