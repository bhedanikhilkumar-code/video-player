// The caption parser stripped tags with /<[^>]*>/, which is quadratic on a cue made of "<" characters
// (300k of them took ~30 s and froze the tab on every subtitle load). It must finish fast.
const fs = require("fs"), assert = require("assert"), cp = require("child_process");
if (process.argv[2] === "child") {
  const ln = fs.readFileSync(__dirname + "/../index.html", "utf8").split("\n").find(l => l.startsWith("    function parse(text){var out=[];"));
  const time = s => s.replace(",", ".").split(":").map(Number).reduce((a, x) => a * 60 + x, 0);
  const parse = new Function("time", ln + ";return parse;")(time);
  const ok = parse("WEBVTT\n\n00:00:01.000 --> 00:00:02.000\n<i>Hi</i> there");
  if (ok.length !== 1 || ok[0].text !== "Hi there") process.exit(2);
  parse("WEBVTT\n\n00:00:01.000 --> 00:00:02.000\n" + "<".repeat(300000));
  process.exit(0);
}
const r = cp.spawnSync(process.execPath, [__filename, "child"], { timeout: 10000 });
assert.strictEqual(r.status, 0, "caption parsing hung or broke on an angle-bracket flood (status " + r.status + ")");
console.log("ok round3204");
