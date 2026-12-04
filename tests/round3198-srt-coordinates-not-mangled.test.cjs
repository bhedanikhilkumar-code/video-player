// SRT timing lines can carry SubRip coordinates (X1:100 X2:200 ...). The converter used to run its
// timestamp rewrite over the whole line and turned those into bogus times. Only the two timestamps may change.
const fs = require("fs"), assert = require("assert");
const src = fs.readFileSync(__dirname + "/../index.html", "utf8");
const a = src.indexOf("function srtToVtt"), b = src.indexOf("function subDecode", a);
assert(a > 0 && b > a);
const srtToVtt = new Function(src.slice(a, b) + "; return srtToVtt;")();
const out = srtToVtt("1\n00:00:05,000 --> 00:00:07,500  X1:100 X2:200 Y1:50 Y2:80\nHi\n\n2\n00:15,5 --> 00:17,25\nOld style");
assert(out.includes("00:00:05.000 --> 00:00:07.500  X1:100 X2:200 Y1:50 Y2:80"), out);
assert(out.includes("00:00:15.500 --> 00:00:17.250\nOld style"), out);
console.log("ok round3198");
