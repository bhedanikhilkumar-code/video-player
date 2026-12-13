/* Round 354: feature-finder rows and What's new jump targets must point at an id the
   page can actually build - a renamed or removed id turns "Jump to it" into a dead
   button. Ids are created many ways (markup, .id = "...", card factories with the id
   as an argument, CSS rules), so instead of collecting ids the test strips every
   "#id" anchor reference and then checks the id still appears somewhere else in the
   source (quoted, or as a CSS #id rule). Verified against the live DOM: exactly 4 of
   723 anchors are conditional by design, and all four pass this check. */
const fs = require("fs");
const path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

const anchors = new Set();
for (const m of src.matchAll(/\["[^"\n]{2,80}",\s*"[^"\n]{2,400}",\s*"(#[-A-Za-z0-9_]+)"\]/g)) anchors.add(m[1]);
for (const m of src.matchAll(/__vpWnew283\(\s*"[^"\n]{2,120}",\s*"(#[-A-Za-z0-9_]+)"/g)) anchors.add(m[1]);
for (const m of src.matchAll(/WNEW\.unshift\(\["[^"\n]{2,120}",\s*"(#[-A-Za-z0-9_]+)"/g)) anchors.add(m[1]);
// tips: ["text", "#selector"] pairs in the TIPS list
const tips = src.match(/var TIPS = \[([\s\S]*?)\n  \];/);
if (tips) for (const m of tips[1].matchAll(/"(#[-A-Za-z0-9_]+)"/g)) anchors.add(m[1]);

// remove every "#id" reference (anchor lists, jump special cases) for anchor ids
let work = src;
anchors.forEach((a) => { work = work.split('"' + a + '"').join('""'); });

// Round 9416/9424 added a third shape: a What's new row whose jump is a function, not an element.
// The jump handler sees "#vpSubWhy9416" and calls window.__vpSubWhy9416(), which opens the card, so
// there is no element carrying that id to find. A function the page defines is as real a target as
// an element or a CSS rule; an anchor that resolves to none of the three is still a dead button.
const bad = [];
anchors.forEach((a) => {
  const id = a.slice(1);
  const quoted = work.includes('"' + id + '"') || work.includes("'" + id + "'");
  const css = new RegExp("#" + id + "[{:.,\\s\\[]").test(work);
  const fn = new RegExp("window\\._{0,2}" + id + "\\s*=\\s*function").test(work);
  if (!quoted && !css && !fn) bad.push(a);
});
if (bad.length) {
  console.error("anchors with no matching element anywhere in the source:\n" + bad.join("\n"));
  process.exit(1);
}
console.log("Round 354 anchors: all " + anchors.size + " feature-finder/What's new jump targets resolve to something the page builds.");
