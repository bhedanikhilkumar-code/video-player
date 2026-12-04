// Playlist A to Z and playlist group names compared as plain text, so "Playlist 10"
// sorted before "Playlist 2". Both must use natural number order.
const fs = require("fs"), assert = require("assert");
const lines = fs.readFileSync(__dirname + "/../index.html", "utf8").split("\n");
const a = lines.find(l => l.includes("if (plSortAZ) order.sort"));
assert(a && a.includes("{ numeric: true }"), "playlist A-Z not natural");
const g = lines.find(l => l.includes("return out.sort(function (a, b) { return a.toLowerCase().localeCompare"));
assert(g && g.includes("{ numeric: true }"), "group names not natural");
console.log("ok round3192");
