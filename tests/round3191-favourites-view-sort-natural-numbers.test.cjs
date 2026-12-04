// Favourites and playlist view sorts (A to Z, Shortest, Longest tie-break) compared titles
// as plain text, so "Episode 10" landed before "Episode 2". They must sort numbers naturally.
const fs = require("fs"), assert = require("assert");
const src = fs.readFileSync(__dirname + "/../index.html", "utf8");
const lines = src.split("\n");
const start = lines.findIndex(l => l.includes("function favView()"));
assert(start > 0, "favView not found");
const block = lines.slice(start, start + 90).join("\n");
const plain = (block.match(/\.localeCompare\(String\(b\.title \|\| "~"\)\.toLowerCase\(\)\)/g) || []).length;
const natural = (block.match(/\.localeCompare\(String\(b\.title \|\| "~"\)\.toLowerCase\(\), undefined, \{ numeric: true \}\)/g) || []).length;
assert.strictEqual(plain, 0, "plain title compare left in view sorts");
assert(natural >= 6, "expected natural compares, got " + natural);
const t = ["episode 10", "episode 2", "episode 1"].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
assert.deepStrictEqual(t, ["episode 1", "episode 2", "episode 10"]);
console.log("ok round3191");
