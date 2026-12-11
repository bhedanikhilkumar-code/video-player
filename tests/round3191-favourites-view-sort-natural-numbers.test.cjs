// Favourites and playlist view sorts (A to Z, Shortest, Longest tie-break) compared titles
// as plain text, so "Episode 10" landed before "Episode 2". They must sort numbers naturally.
const fs = require("fs"), assert = require("assert");
const src = fs.readFileSync(__dirname + "/../index.html", "utf8");
const lines = src.split("\n");
const start = lines.findIndex(l => l.includes("function favView()"));
assert(start > 0, "favView not found");
const block = lines.slice(start, start + 90).join("\n");
// Round 5627: the view sorts compare the shared natural-sort key now (sortAzKey5620, round
// 5620), so counting one hand-written compare shape went stale and the test reported zero
// compares in a block that has six. It counts every compare in the block instead and requires
// all of them to be numeric, whatever they compare.
const compares = (block.match(/\.localeCompare\(/g) || []).length;
const natural = (block.match(/\.localeCompare\([^\n]*numeric: true/g) || []).length;
assert.strictEqual(compares - natural, 0, "a view sort compares titles without natural order (" + (compares - natural) + " of " + compares + ")");
assert(natural >= 6, "expected natural compares, got " + natural);
const t = ["episode 10", "episode 2", "episode 1"].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
assert.deepStrictEqual(t, ["episode 1", "episode 2", "episode 10"]);
console.log("ok round3191");
