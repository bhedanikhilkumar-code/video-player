// Lyrics embedded in a media file: with [offset:2000] a line stamped 00:01.00 landed before 0. It was clamped to 0 and shown
// as a line at the very start. The lyric panel, cue list and caption paths drop such lines; this path now does too.
const fs = require("fs"), assert = require("assert");
const src = fs.readFileSync(__dirname + "/../index.html", "utf8");
const a = src.indexOf("  function lrc(text) {\n    var out = [], any = false, offMs = 0;"), b = src.indexOf("function paintLyrics", a);
assert.ok(a > 0 && b > a, "lrc function not found");
const lrc = new Function(src.slice(a, b) + "; return lrc;")();
const r = lrc("[offset:2000]\n[00:01.00]early\n[00:05.00]later");
assert.deepStrictEqual(r.rows.map(x => x.x), ["later"], "early line must be dropped: " + JSON.stringify(r));
assert.strictEqual(r.rows[0].t, 3, "later line keeps its shifted time");
console.log("ok round3305");
