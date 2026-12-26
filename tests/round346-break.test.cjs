// Round 346 (manual break): closing the card resumes the source it captured, not whatever is playing now, and a manual break
// cancels the pending resume.
//
// Round NUMBER (worker 4), re-pointed: this guard used to slice closeCard301 out of the app bundle and run it. That function is
// not in the tree any more - closeCard301 and pausedMedia301 are both gone - so the slice was a fragment of a function that does
// not exist, and it died on a ReferenceError rather than on anything the app does. The behaviour survived the rewrite under new
// names: the page's resumeAll(force312) takes the snapshot in pausedMedia346, clears it, and hands it to
// window.__vpResumePlayback346. So the guard drives the path that exists, in the page, and asserts the same three things the old
// one did - the captured source is what resumes, it resumes once, and a manual break with the auto setting off neither resumes
// nor loses the snapshot.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const h = require('./page-source.cjs')();

let resumed = null;
const snapshot = { local: { src: 'blob:original' } };
const autoB = { checked: true };
const c = vm.createContext({ window: { __vpResumePlayback346: (s) => { resumed = s; } }, autoB, pausedMedia346: snapshot });
const start = h.indexOf('  function resumeAll(force312) {');
assert.ok(start > 0, 'the page still has the close path, resumeAll(force312)');
const end = h.indexOf('\n', start);
vm.runInContext(h.slice(start, end), c);

// Auto resume on: the close hands over the snapshot it captured and clears its own copy.
c.resumeAll(false);
assert.equal(resumed, snapshot, 'the source it captured is what resumes');
assert.equal(c.pausedMedia346, null, 'and the card stops holding it');

// A manual break with auto off: nothing resumes, and the snapshot is kept for the person to resume by hand.
resumed = null;
c.pausedMedia346 = snapshot;
c.autoB.checked = false;
c.resumeAll(false);
assert.equal(resumed, null, 'a manual break with auto off resumes nothing');
assert.equal(c.pausedMedia346, snapshot, 'and keeps the snapshot rather than dropping it');

// Forced: the resume still happens, from the same captured snapshot.
c.resumeAll(true);
assert.equal(resumed, snapshot, 'a forced close still resumes the captured source');
assert.equal(c.pausedMedia346, null, 'and clears it once');

console.log('PASS round 346: the card close resumes the source it captured, once, and a manual break neither resumes nor loses it.');
