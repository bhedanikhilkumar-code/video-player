// SRT cues exported from ASS editors contain override blocks such as {\an8} and {\i1}.
// WebVTT does not know them, so they appeared as literal text. They must be removed; ordinary braces stay.
const fs = require("fs"), assert = require("assert");
const src = fs.readFileSync(__dirname + "/../index.html", "utf8");
const a = src.indexOf("function srtToVtt"), b = src.indexOf("function subDecode", a);
const srtToVtt = new Function(src.slice(a, b) + "; return srtToVtt;")();
const out = srtToVtt("1\n00:00:01,000 --> 00:00:02,000\n{\\an8}Top line\n{\\i1}Slanted{\\i0} text\n\n2\n00:00:03,000 --> 00:00:04,000\nKeep {this} brace");
assert(out.includes("\nTop line\nSlanted text\n"), out);
assert(out.includes("Keep {this} brace"), out);
assert(!/\{\\/.test(out), out);
console.log("ok round3199");
