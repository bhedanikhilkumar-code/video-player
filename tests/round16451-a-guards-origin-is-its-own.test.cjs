// GUARD-BUDGET: 20 s - measured 1.5 s in this box's own pool on 2026-12-30 (a fixture build and one ls-remote), plus margin.
// Round 16451 (w13): a guard's fixture reads its own refs, not the live repository's.
//
// tests/fixture-repo.cjs pointed the fixture's `origin` at this repository. The API was stubbed, so nothing could be written,
// but a landing driven there still READ the live refs: my run of tests/round14846 picked v335.9 because w9-notes had claimed it a
// minute earlier, and the same run printed "the tree had no row for 16439 and 16446" off the live ledger. A guard's verdict must
// not depend on what another lane claimed while it ran.
//
// The fixture keeps its own bare origin now, seeded with main and with the claims a guard asks for. This asserts what a person
// reads: the refs the fixture's origin carries are exactly the ones the guard seeded, and origin is not this repository.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { fixtureRepo, ROOT } = require('./fixture-repo.cjs');

const SEEDED = '999001';
const fx = fixtureRepo({ claims: [{ number: SEEDED, lane: 'w13', why: 'seeded by this guard' }] });
const git = (...a) => execFileSync('git', a, { cwd: fx.dir, encoding: 'utf8' }).trim();

const url = git('config', '--get', 'remote.origin.url');
const realUrl = (() => { try { return execFileSync('git', ['config', '--get', 'remote.origin.url'], { cwd: ROOT, encoding: 'utf8' }).trim(); } catch (e) { return ''; } })();
assert.ok(url.startsWith(fx.work), 'the fixture\'s origin should be inside its own work directory, not ' + url);
if (realUrl) assert.notEqual(url, realUrl, 'the fixture\'s origin must not be this repository');

const listed = git('ls-remote', 'origin', 'refs/claims/*').split('\n').filter(Boolean)
  .map((line) => line.split('\t')[1]);
assert.deepEqual(listed, ['refs/claims/' + SEEDED],
  'the fixture\'s origin should carry exactly the claim this guard seeded, and it carries ' + listed.length
  + ' (' + listed.slice(0, 5).join(', ') + ') - a guard that reads the live claims turns on another lane\'s work');

const main = git('rev-parse', 'origin/main');
assert.equal(main, fx.head, 'the fixture\'s origin should stand on the commit the fixture was built at');

console.log('round 16451: a guard\'s fixture origin is its own bare repository, carrying main and only the claims the guard seeded');
