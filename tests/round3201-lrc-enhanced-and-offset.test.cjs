// Embedded lyrics in LRC form: enhanced word stamps (<00:12.30>) showed up as text, and the [offset:] tag was ignored.
const fs = require("fs"), assert = require("assert");
const src = fs.readFileSync(__dirname + "/../index.html", "utf8");
const a = src.indexOf("  function lrc(text)"), b = src.indexOf("function paintLyrics", a);
assert(a > 0 && b > a);
const lrc = new Function(src.slice(a, b) + "; return lrc;")();
const r = lrc("[offset:+500]\n[00:10.00]<00:10.00>Hello <00:10.50>world\n[00:12.00]Next line");
assert.deepStrictEqual(r.rows.map(x => x.x), ["Hello world", "Next line"]);
assert(Math.abs(r.rows[0].t - 9.5) < 1e-6 && Math.abs(r.rows[1].t - 11.5) < 1e-6, JSON.stringify(r.rows));
assert(r.synced);
console.log("ok round3201");
