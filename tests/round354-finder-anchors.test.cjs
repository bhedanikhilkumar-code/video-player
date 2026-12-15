/* Round 354: feature-finder rows and What's new jump targets must point at an id the
   page can actually build - a renamed or removed id turns "Jump to it" into a dead
   button. Ids are created many ways (markup, .id = "...", card factories with the id
   as an argument, CSS rules), so instead of collecting ids the test strips every
   "#id" anchor reference and then checks the id still appears somewhere else in the
   source (quoted, or as a CSS #id rule). Verified against the live DOM: exactly 4 of
   723 anchors are conditional by design, and all four pass this check.

   Round 8682: same question, one pass instead of 1,337. The old shape stripped the
   anchor references and then ran four whole-string scans per anchor, which was 35 s
   once the app's script moved into its own files and the page text grew to 10.8 MB.
   The evidence is now indexed once - quoted ids, CSS #id rules, and window.__id =
   function - and each anchor is a set lookup. What it proves is unchanged: an anchor
   resolves if any one of those three exists somewhere else in the source. Nothing
   here has ever claimed an id is unique, and nothing here starts to. */
const src = require('./page-source.cjs')();

const anchors = new Set();
for (const m of src.matchAll(/\["[^"\n]{2,80}",\s*"[^"\n]{2,400}",\s*"(#[-A-Za-z0-9_]+)"\]/g)) anchors.add(m[1]);
for (const m of src.matchAll(/__vpWnew283\(\s*"[^"\n]{2,120}",\s*"(#[-A-Za-z0-9_]+)"/g)) anchors.add(m[1]);
for (const m of src.matchAll(/WNEW\.unshift\(\["[^"\n]{2,120}",\s*"(#[-A-Za-z0-9_]+)"/g)) anchors.add(m[1]);
// tips: ["text", "#selector"] pairs in the TIPS list
const tips = src.match(/var TIPS = \[([\s\S]*?)\n  \];/);
if (tips) for (const m of tips[1].matchAll(/"(#[-A-Za-z0-9_]+)"/g)) anchors.add(m[1]);

// Every "#id" reference is dropped in one pass, so an anchor cannot count as evidence for itself.
const work = src.replace(/"#[-A-Za-z0-9_]+"/g, '""');

// Round 9416/9424 added a third shape: a What's new row whose jump is a function, not an element.
// The jump handler sees "#vpSubWhy9416" and calls window.__vpSubWhy9416(), which opens the card, so
// there is no element carrying that id to find. A function the page defines is as real a target as
// an element or a CSS rule; an anchor that resolves to none of the three is still a dead button.
const quoted = new Set();
for (const m of work.matchAll(/"([-A-Za-z0-9_]+)"/g)) quoted.add(m[1]);
for (const m of work.matchAll(/'([-A-Za-z0-9_]+)'/g)) quoted.add(m[1]);
const css = new Set();
for (const m of work.matchAll(/#([-A-Za-z0-9_]+)(?=[{:.,\s\[])/g)) css.add(m[1]);
const fn = new Set();
for (const m of work.matchAll(/window\._{0,2}([-A-Za-z0-9_]+)\s*=\s*function/g)) fn.add(m[1]);

const bad = [];
anchors.forEach((a) => {
  const id = a.slice(1);
  if (!quoted.has(id) && !css.has(id) && !fn.has(id)) bad.push(a);
});
if (bad.length) {
  console.error("anchors with no matching element anywhere in the source:\n" + bad.join("\n"));
  process.exit(1);
}
console.log("Round 354 anchors: all " + anchors.size + " feature-finder/What's new jump targets resolve to something the page builds.");
