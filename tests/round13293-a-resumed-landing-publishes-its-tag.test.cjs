// Round 13293 (w9): a landing publishes its tag on every path that merges, and says so in the repo when it cannot.
//
// Two landings merged today with no tag, no dispatch, no error and no skip line: 13251 (47.1.0) and 13257 (47.2.0). The
// cause is in the code, not in either lane's log: publish_release() was called on exactly one of the three merge paths in
// land.py - the finish path at the end of main(). The other two live in resume(), which is where a landing goes when its
// first finish was cut before the merge or when the call that merged it died. The resume path even prints what it thinks it
// owes - "the two things it left: delete the branch and read the Pages check" - and a tag is not one of them.
//
// resume() has two branches of its own, so this guard drives both rather than one: a pull request the stand-in says is
// already merged, and a pull request still open that this call merges. Then it drives the case the record exists for - a
// landing that merges and cannot publish its tag at all - and asserts the row is COMMITTED to the repository, because a row
// written into a file and never committed is the same silent gap with more code.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const tagPosts = (calls) => calls.filter((c) => c.method === 'POST' && /\/git\/tags$/.test(c.path));

// 1. The "already merged" branch: the merge happened in a call that died, this one finishes it and owes the tag.
{
  const fx = fixtureRepo();
  const r = fx.run(['--resume', '1']);
  const out = (r.stdout || '') + (r.stderr || '');
  assert.match(out, /was already merged as/, 'the resume took the already-merged branch: ' + out.slice(-700));
  assert.match(out, /published tag v44\.5/, 'and published the tag for the version its merge carries: ' + out.slice(-900));
  const calls = fx.calls();
  assert.ok(tagPosts(calls).length >= 1, 'it asked GitHub for a tag object');
  assert.ok(calls.some((c) => /package-release\.yml\/dispatches$/.test(c.path)), 'and dispatched the release for it');
  fx.cleanup();
}

// 2. The "cut before the merge" branch: this call does the merge, and owes the tag just the same.
{
  const fx = fixtureRepo({ env: { VP_LAND_API_STUB_PR_OPEN: '1' } });
  const r = fx.run(['--resume', '1']);
  const out = (r.stdout || '') + (r.stderr || '');
  assert.match(out, /LANDED commit=/, 'the resume merged the pull request: ' + out.slice(-700));
  const calls = fx.calls();
  assert.ok(calls.some((c) => /\/pulls\/1\/merge$/.test(c.path)), 'the merge went through the pull request');
  assert.ok(tagPosts(calls).length >= 1, 'and the landing asked GitHub for a tag object on this branch too');
  assert.ok(calls.some((c) => /package-release\.yml\/dispatches$/.test(c.path)), 'and dispatched the release');
  fx.cleanup();
}

// 3. A landing that cannot publish its tag commits the row, rather than finishing in silence.
{
  const fx = fixtureRepo({ env: { VP_LAND_API_STUB_FAIL_TAGS: '1' } });
  const r = fx.run(['--resume', '1']);
  const out = (r.stdout || '') + (r.stderr || '');
  assert.match(out, /recorded 44\.5\.0 .* in rounds\/needs-tag\.md/, 'the version it could not name is recorded: '
    + out.slice(-900));
  const wrote = fx.calls().filter((c) => c.method === 'PUT' && /\/contents\/rounds\/needs-tag\.md$/.test(c.path));
  assert.equal(wrote.length, 1, 'the record is one commit to the repository');
  const body = wrote[0].body || {};
  assert.equal(body.branch, 'main', 'committed to main, not written into a worktree nobody commits');
  assert.match(String(body.message || ''), /records a version it could not tag/, 'the commit says what it is: ' + body.message);
  const written = Buffer.from(body.content || '', 'base64').toString('utf8');
  assert.match(written, /44\.5\.0/, 'the row carries the version: ' + written.slice(0, 300));
  assert.match(written, /c{8}/, 'and the merge it belongs to: ' + written.slice(0, 300));
  assert.equal(fs.existsSync(path.join(fx.dir, 'rounds', 'needs-tag.md')), false,
    'and nothing was left uncommitted in the tree');
  fx.cleanup();
}

// 4. The seam with 13309 and 13291: a repair round that declares no version resumes, and its merge carries the base's
// version - which that round's own landing already published. Publishing it here would stop on 13291's rule with the merge
// already on main, which is the wound 13291 exists to close. It must publish nothing, and say so.
{
  const fx = fixtureRepo({ env: { VP_LAND_API_STUB_SAME_VERSION: '1', VP_LAND_API_STUB_TAGS: 'v44.5' } });
  const r = fx.run(['--resume', '1']);
  const out = (r.stdout || '') + (r.stderr || '');
  assert.doesNotMatch(out, /already on origin, so this merge cannot publish it/,
    'a resume whose merge introduces no version is not stopped by the published-version rule after its merge: '
    + out.slice(-900));
  assert.match(out, /introduces no version and publishes none/, 'and it says so rather than skipping in silence: '
    + out.slice(-900));
  assert.match(out, /LANDED commit=/, 'the landing finished: ' + out.slice(-700));
  assert.equal(tagPosts(fx.calls()).length, 0, 'no tag object was asked for');
  assert.ok(!fx.calls().some((c) => /package-release\.yml\/dispatches$/.test(c.path)), 'and no release was dispatched');
  const wrote = fx.calls().filter((c) => c.method === 'PUT' && /\/contents\/rounds\/needs-tag\.md$/.test(c.path));
  assert.equal(wrote.length, 0, 'and nothing was recorded as a version it could not tag');
  fx.cleanup();
}

console.log('round 13293: both resume branches publish the tag, and a landing that cannot tag commits the record');
