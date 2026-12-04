// .ass / .ssa subtitle files could not be loaded (the loader only knew .srt and .vtt). They are now
// converted to WebVTT: Dialogue timing and text kept, styling and override tags dropped, \N turned into a line break.
const fs = require("fs"), assert = require("assert");
const src = fs.readFileSync(__dirname + "/../index.html", "utf8");
const a = src.indexOf("function assToVtt"), b = src.indexOf("function subDecode", a);
assert(a > 0 && b > a, "assToVtt missing");
const srtToVtt = new Function(src.slice(a, b) + "; return srtToVtt;")();
const ass = ["[Script Info]", "Title: t", "", "[V4+ Styles]", "Format: Name, Fontname", "Style: Default,Arial", "", "[Events]",
  "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  "Dialogue: 0,0:00:05.50,0:00:07.00,Default,,0,0,0,,{\\an8}Second, with comma\\Nline two",
  "Dialogue: 0,0:00:01.00,0:00:03.25,Default,,0,0,0,,First"].join("\r\n");
const out = srtToVtt(ass);
assert(out.startsWith("WEBVTT"), out);
assert(out.indexOf("First") < out.indexOf("Second"), "cues sorted by start: " + out);
assert(out.includes("00:00:01.000 --> 00:00:03.250\nFirst"), out);
assert(out.includes("00:00:05.500 --> 00:00:07.000\nSecond, with comma\nline two"), out);
assert(/id="lpSubFile" type="file" accept="[^"]*\.ass/.test(src), "file picker accepts .ass");
console.log("ok round3200");
