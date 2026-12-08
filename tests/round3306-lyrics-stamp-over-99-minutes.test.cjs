// The lyrics panel parser only read stamps with 1-2 digit minutes, so a line stamped [105:30.00] in a long recording was ignored,
// while the caption and cue paths accept it. Three digit minutes now count.
const fs = require("fs"), assert = require("assert");
const src = fs.readFileSync(__dirname + "/../index.html", "utf8");
const a = src.indexOf("  function lrcParse(lrc) {"), b = src.indexOf("function lyrAutoPaint", a);
assert.ok(a > 0 && b > a, "lrcParse not found");
const lrcParse = new Function(src.slice(a, b) + "; return lrcParse;")();
const r = lrcParse("[00:10.00]first\n[105:30.00]late");
assert.ok(r, "parser returned nothing");
assert.deepStrictEqual(r.lines, ["first", "late"], "the 105 minute line was lost: " + JSON.stringify(r));
assert.strictEqual(r.times[1], 105 * 60 + 30);
console.log("ok round3306");
