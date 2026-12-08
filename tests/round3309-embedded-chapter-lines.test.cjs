// Embedded chapters are handed to the typed-list importer as one text line each. A title holding a line break
// (an ID3 chapter title can) split into two lines, so its second half became a chapter of its own; a chapter
// with no usable time produced a "NaN:NaN" line. Titles are now flattened to one line and unusable times skipped.
const fs = require("fs"), assert = require("assert");
const src = fs.readFileSync(__dirname + "/../index.html", "utf8");
const a = src.indexOf("  function stamp(sec) {"), b = src.indexOf("  function addChapters(list, src)", a);
const c = src.indexOf("function chapterLines3309("), d = src.indexOf("\n  function addChapters", c);
assert.ok(a > 0 && c > 0, "helpers not found");
const f = new Function(src.slice(a, b) + src.slice(c, d) + "; return chapterLines3309;")();
const lines = f([{ t: 0, title: "Intro\n5:00 Fake chapter" }, { t: NaN, title: "Bad" }, { t: 65, title: "" }, { t: Infinity, title: "Inf" }]);
assert.deepStrictEqual(lines, ["0:00 Intro 5:00 Fake chapter", "1:05 Chapter 3"], JSON.stringify(lines));
console.log("ok round3309");
