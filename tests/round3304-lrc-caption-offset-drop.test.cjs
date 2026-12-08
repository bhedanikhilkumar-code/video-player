// With [offset:2000] a line stamped 00:01.00 lands before the start of the file. The lyric panel and the cue list drop it,
// but the caption converter clamped it to 0 and flashed it at the very start. It now drops it too.
const fs = require("fs"), assert = require("assert");
const src = fs.readFileSync(__dirname + "/../index.html", "utf8");
const a = src.indexOf("function assToVtt"), b = src.indexOf("function subDecode", a);
const f = new Function(src.slice(a, b) + "; return srtToVtt;")();
const out = f("[offset:2000]\n[00:01.00]early\n[00:05.00]later");
assert.ok(!out.includes("early"), "a line shifted before 0 must be dropped: " + JSON.stringify(out));
assert.ok(out.includes("00:00:03.000 --> 00:00:08.000\nlater"), "the in-range line must keep its shifted time: " + JSON.stringify(out));
console.log("ok round3304");
