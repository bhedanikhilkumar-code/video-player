// The own-subtitle parser and the subtitle search parser stripped tags with unbounded /<[^>]*>/ and /\{[^}]*\}/,
// which are quadratic on a cue made of "<" or "{" (a 2 MB file froze the tab). They must finish fast and still strip normal tags.
const fs = require("fs"), assert = require("assert"), cp = require("child_process");
if (process.argv[2] === "child") {
  const src = fs.readFileSync(__dirname + "/../index.html", "utf8");
  const a = src.indexOf("  function tsec(s)"), b = src.indexOf("  function entry()", a);
  // The slice between tsec and entry now carries a window.__vpShapes9230 helper that the page
  // defines at load time, so the child runs it against a bare window instead of dying on the
  // missing global before it reaches the parsers. The parsers and their assertions are untouched.
  const parse = new Function("var window = {}; var document = {}; " + src.slice(a, b) + "; return parse;")();
  const c = src.indexOf("  function vttToSec"), d = src.indexOf("    return out;\n  }", c) + "    return out;\n  }".length;
  const parseCues = new Function("var window = {}; var document = {}; " + src.slice(c, d) + "; return parseCues;")();
  const hdr = "WEBVTT\n\n00:00:01.000 --> 00:00:02.000\n";
  const p1 = parse(hdr + "<i>Hi</i> {\\an8}there"), p2 = parseCues(hdr + "<i>Hi</i> there");
  if (p1.length !== 1 || p1[0].t !== "Hi there" || p2.length !== 1 || p2[0].text !== "Hi there") process.exit(2);
  parse(hdr + "<".repeat(300000)); parse(hdr + "{".repeat(300000)); parseCues(hdr + "<".repeat(300000));
  process.exit(0);
}
const r = cp.spawnSync(process.execPath, [__filename, "child"], { timeout: 15000 });
assert.strictEqual(r.status, 0, "parser hung or broke on a bracket flood (status " + r.status + ")");
console.log("ok round3205");
