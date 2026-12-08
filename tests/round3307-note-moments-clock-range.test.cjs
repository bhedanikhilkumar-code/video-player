// "Times to moments" turned a note time like 1:75:30 into a moment at 5130 s (75 minutes read as real minutes), while the
// note time buttons and pop-ups already ignore impossible clock readings. It must skip them too.
const fs = require("fs"), assert = require("assert");
const src = fs.readFileSync(__dirname + "/../index.html", "utf8");
const a = src.indexOf("function noteMomentTimes3307("), b = src.indexOf("\n    function paint()", a);
assert.ok(a > 0 && b > a, "noteMomentTimes3307 not found");
const f = new Function(src.slice(a, b) + "; return noteMomentTimes3307;")();
const r = f("1:75:30 bad\n2:05 intro\n1:02:03 deep");
assert.deepStrictEqual(r.map(x => x.sec), [125, 3723], JSON.stringify(r));
assert.strictEqual(r[0].rest, " intro");
console.log("ok round3307");
