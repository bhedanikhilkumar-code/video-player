// The subtitle picker loads .srt, .vtt, .ass/.ssa and .lrc, so its label (EN/HI/GU) and the "|" shortcut line must say so.
const fs = require("fs"), assert = require("assert");
const src = fs.readFileSync(__dirname + "/../index.html", "utf8");
assert(/id="lpSubBtn" type="button">Load \.srt \/ \.vtt \/ \.ass \/ \.lrc file</.test(src), "EN button label");
assert(src.includes('["#lpSubBtn", "Load .srt / .vtt / .ass / .lrc file", ".srt / .vtt / .ass / .lrc फ़ाइल चुनें"]'), "HI label");
assert(src.includes('"#lpSubBtn": ".srt / .vtt / .ass / .lrc ફાઇલ પસંદ કરો"'), "GU label");
assert(src.includes('load a subtitle .srt / .vtt / .ass / .lrc file</li>'), "shortcut line");
assert(!/Load \.srt \/ \.vtt file/.test(src), "old label left behind");
console.log("ok round3206");
