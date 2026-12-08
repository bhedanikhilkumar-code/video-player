// A note line like "105:30 the ending" was skipped by "Times to moments" (minutes limited to two digits), while the note
// time buttons accept it for long recordings. Three-digit minutes now become moments too.
const fs = require("fs"), assert = require("assert");
const src = fs.readFileSync(__dirname + "/../index.html", "utf8");
const a = src.indexOf("function noteMomentTimes3307("), b = src.indexOf("\n    function paint()", a);
const f = new Function(src.slice(a, b) + "; return noteMomentTimes3307;")();
const r = f("105:30 the ending\n2:05 intro\n1:100:30 bad");
assert.deepStrictEqual(r.map(x => x.sec), [6330, 125], JSON.stringify(r));
console.log("ok round3308");
