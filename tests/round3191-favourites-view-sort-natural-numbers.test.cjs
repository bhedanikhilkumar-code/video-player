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
// Round 8987 added the Oldest-first mode and round 5599 moved the two length sorts onto the shared
// duration lookup, so the view now holds five title compares, not the six this count was written
// against. A count that tracks the mode list goes stale with every mode; each title mode is named
// and checked instead, which is what the count was standing in for.
for (const mode of ["az", "short", "long"]) {
  const line = lines.find((l) => l.includes('favSortMode === "' + mode + '"'));
  assert.ok(line, mode + " view sort must exist");
  const body = lines.slice(lines.indexOf(line), lines.indexOf(line) + 6).join("\n");
  assert.ok(body.includes("sortAzKey5620("), mode + " sort must compare the shared natural key");
  assert.ok(/\.localeCompare\([^\n]*numeric: true/.test(body), mode + " sort must compare numbers naturally");
}
assert(natural >= 3, "expected natural compares for every title mode, got " + natural);
const t = ["episode 10", "episode 2", "episode 1"].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
assert.deepStrictEqual(t, ["episode 1", "episode 2", "episode 10"]);
console.log("ok round3191");
