// With [offset:2000] a line stamped 00:01.00 lands before the start of the file. This test used to pin the caption
// converter dropping it, to match the lyric panel and the cue list.
//
// Round 14751 changed that on purpose: a three-line .lrc loaded as "(2 lines)" because the line the offset pushed
// before the start vanished, and the count the row shows is the count of the file, so the line is kept at the start
// instead. The guard was left behind on the old truth. It now holds the converter's actual rule: nothing in the file
// is lost, the pushed line sits at 00:00, and every other line keeps its shifted time.
const fs = require("fs"), assert = require("assert");
const src = require('./page-source.cjs')();
const a = src.indexOf("function assToVtt"), b = src.indexOf("function subDecode", a);
const f = new Function(src.slice(a, b) + "; return srtToVtt;")();
const out = f("[offset:2000]\n[00:01.00]early\n[00:05.00]later");
assert.ok(out.includes("00:00:00.000 --> 00:00:03.000\nearly"),
  "a line shifted before 0 is kept at the start, not dropped: " + JSON.stringify(out));
assert.ok(out.includes("00:00:03.000 --> 00:00:08.000\nlater"),
  "the in-range line must keep its shifted time: " + JSON.stringify(out));
assert.ok(out.trim().split("\n\n").length === 3,
  "the file's two lines stay two cues: " + JSON.stringify(out));
console.log("ok round3304");
