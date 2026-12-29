// Round 10046 (w16): the cheap shape of the label sweep, for the landing to run.
//
// The rendered proof is a browser sweep that seeds a renamed video and reads every aria-label that names it - 49 of
// them. It costs about seventeen seconds, which is the difference between a bundle round fitting the landing call and
// not, so the landing runs this instead: the page as a browser assembles it must carry the name helper and none of the
// label forms that appended a stored title. The sweep follows as its own round and proves the same thing in the page.
const assert = require('node:assert/strict');
const pageSource = require('./page-source.cjs');

const page = pageSource();
const stale = [
  "T('Play')+': '+(x.title||x.id))",
  "T('Play')+': '+x.title)",
  "T('Play')+': '+c.title)",
  "T('Play')+': '+v.title)",
  "T('Queue')+': '+c.title)",
  "T('Queue')+': '+x.title)",
  "T('Pick')+': '+x.title)",
  'T("Pick") + ": " + (item.title || item.id)',
  'T("Start over") + ": " + (item.title || item.id)',
  'T("Queue") + ": " + (item.title || item.id)',
  "T('Set a date')+': '+(x.title||x.id))",
  "T('Clear date')+': '+(x.title||x.id))",
];
const left = stale.filter((s) => page.indexOf(s) >= 0);
assert.deepEqual(left, [], 'no label builds a video name from a stored title any more: ' + JSON.stringify(left));
assert.ok(page.indexOf('window.customName480 = customName480') >= 0,
  'the page exposes the name helper, so its own inline scripts can name a video the way the rows do');
assert.ok(page.indexOf('(window.customName480 && window.customName480(x.id))') >= 0,
  'and the recent row uses it for its Play again chip');
console.log('PASS no stale label form is on the page, and the name helper is exposed (' + page.length + ' chars assembled)');
