// ASS times such as 0:01:75.00 (75 seconds) were copied into the caption file as "00:01:75.000".
// WebVTT only allows seconds and minutes below 60, so the browser dropped that caption. They are now normalised.
const fs = require("fs"), assert = require("assert");
const src = fs.readFileSync(__dirname + "/../index.html", "utf8");
const a = src.indexOf("function assToVtt"), b = src.indexOf("function subDecode", a);
const f = new Function(src.slice(a, b) + "; return assToVtt;")();
const out = f("[Events]\nFormat: Start, End, Text\nDialogue: 0:01:75.00,0:02:90.50,Hello\nDialogue: 0:00:01.00,0:00:02.00,First");
assert.ok(out.includes("00:02:15.000 --> 00:03:30.500"), "overflowing seconds were not carried into minutes: " + JSON.stringify(out));
assert.ok(out.indexOf("First") < out.indexOf("Hello"), "cues must stay in time order");
assert.ok(!/:(6\d|[7-9]\d)\./.test(out), "a time with 60+ in a field remains: " + JSON.stringify(out));
console.log("ok round3302");
