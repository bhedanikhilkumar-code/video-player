// A 2 MB subtitle full of "{" made the ASS/SRT tag-stripping regexes quadratic and froze the tab.
// The converter must finish quickly on such input. Run in a child process with a hard timeout.
const fs = require("fs"), assert = require("assert"), cp = require("child_process");
if (process.argv[2] === "child") {
  const src = fs.readFileSync(__dirname + "/../index.html", "utf8");
  const a = src.indexOf("function assToVtt"), b = src.indexOf("function subDecode", a);
  const f = new Function(src.slice(a, b) + "; return srtToVtt;")();
  f("[Events]\nFormat: Start, End, Text\nDialogue: 0:00:01.00,0:00:02.00," + "{".repeat(400000));
  f("00:00:01,000 --> 00:00:02,000\n" + "{\\".repeat(400000));
  process.exit(0);
}
const r = cp.spawnSync(process.execPath, [__filename, "child"], { timeout: 15000 });
assert.strictEqual(r.status, 0, "subtitle conversion did not finish within 15 s on a brace flood");
console.log("ok round3203");
