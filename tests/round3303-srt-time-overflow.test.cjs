// SRT/VTT timings like 00:00:75,000 or 00:90:00,000 (minutes or seconds of 60+) were passed on unchanged and the browser dropped the caption.
const fs = require("fs"), assert = require("assert");
const src = fs.readFileSync(__dirname + "/../index.html", "utf8");
const a = src.indexOf("function assToVtt"), b = src.indexOf("function subDecode", a);
const f = new Function(src.slice(a, b) + "; return srtToVtt;")();
const out = f("1\n00:00:75,000 --> 00:90:00,500\nHello\n\n2\n00:01:05,250 --> 00:01:06,000 line:90%\nKeep");
assert.ok(out.includes("00:01:15.000 --> 01:30:00.500"), "overflow not carried: " + JSON.stringify(out));
assert.ok(out.includes("00:01:05.250 --> 00:01:06.000 line:90%"), "normal cue or its settings changed: " + JSON.stringify(out));
console.log("ok round3303");
