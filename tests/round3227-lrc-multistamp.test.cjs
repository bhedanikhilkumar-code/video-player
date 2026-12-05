// Auto-lyrics (LRCLIB) LRC parser: a line with several leading stamps like
// "[00:10.00][00:30.00]chorus" kept the second stamp as literal text and never
// showed at 0:30, the [offset:] tag was ignored, and enhanced word stamps
// (<00:12.30>) leaked into the sung line. The captions and embedded-lyrics
// parsers already handle all three.
const fs = require("fs"), assert = require("assert");
const src = fs.readFileSync(__dirname + "/../index.html", "utf8");
const a = src.indexOf("  function lrcParse(lrc)"), b = src.indexOf("  function lyrAutoPaint()", a);
assert(a > 0 && b > a);
const lrcParse = new Function(src.slice(a, b) + "; return lrcParse;")();

// One line, several stamps: same words at each time, in time order.
const multi = lrcParse("[00:30.00][00:10.00]chorus\n[00:20.00]verse");
assert.deepStrictEqual(multi.times, [10, 20, 30], JSON.stringify(multi));
assert.deepStrictEqual(multi.lines, ["chorus", "verse", "chorus"], JSON.stringify(multi));

// [offset:] shifts every stamp (milliseconds, signed).
const off = lrcParse("[offset:+500]\n[00:10.00]shifted");
assert(Math.abs(off.times[0] - 9.5) < 1e-6, JSON.stringify(off));
assert.strictEqual(off.lines[0], "shifted");

// Enhanced word stamps are dropped from the sung text.
const enh = lrcParse("[00:12.00]<00:12.00>Hello <00:12.50>world");
assert.strictEqual(enh.lines[0], "Hello world", JSON.stringify(enh));

// Plain lines without stamps and empty beat lines stay ignored.
assert.strictEqual(lrcParse("[ti:Song]\n[00:05.00]\nplain row"), null);
console.log("ok round3227");
