// A .lrc lyric file picked in the subtitle loader was passed through as plain text and showed nothing.
// It must become WebVTT captions: each lyric line lasts until the next one.
const fs = require("fs"), assert = require("assert");
const src = fs.readFileSync(__dirname + "/../index.html", "utf8");
const a = src.indexOf("function lrcToVtt"), b = src.indexOf("function subDecode", a);
assert(a > 0 && b > a, "lrcToVtt missing");
const srtToVtt = new Function(src.slice(a, b) + "; return srtToVtt;")();
const out = srtToVtt("[ti:Song]\n[offset:+500]\n[00:10.00]First line\n[00:14.50]Second <00:15.00>line\n[00:40.00]Last");
assert(out.startsWith("WEBVTT"), out);
assert(out.includes("00:00:09.500 --> 00:00:14.000\nFirst line"), out);
assert(out.includes("00:00:14.000 --> 00:00:22.000\nSecond line"), out);
assert(out.includes("00:00:39.500 --> 00:00:44.500\nLast"), out);
assert(/id="lpSubFile" type="file" accept="[^"]*\.lrc/.test(src));
console.log("ok round3202");
