// GUARD-BUDGET: 60 s
// Round 17655 (w17): no two merges that carry a version may carry the same one.
//
// Every merge on main that moves package.json is a round that wrote a version. Two of them sharing a version means one
// round's tag and release name a commit that is not the only one wearing it - the release trail stops saying which merge
// a version belongs to. Rounds that do not write a version at all (test-only and tooling rounds) keep the version their
// base already had, by rule, so they are not counted here: counting them would call a shared version a defect when the
// version was never theirs.
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const git = (args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
const DEPTH = Number(process.env.VP_VERSION_GUARD_DEPTH || 200);

const shas = git(['log', '--merges', '-n', String(DEPTH), '--format=%h', 'origin/main']).split('\n').filter(Boolean);
// A merge's own diff is empty, so the files a merge brought in are read against its first parent - that is the round.
const carriers = shas.filter((sha) => git(['show', '--first-parent', '--name-only', '--format=', sha]).split('\n').includes('package.json'));
assert.ok(carriers.length >= 10, 'the last ' + DEPTH + ' merges carry version rounds to compare: ' + carriers.length);

const seen = new Map();
for (const sha of carriers) {
  let version = null;
  try { version = JSON.parse(git(['show', sha + ':package.json'])).version; } catch (e) { continue; }
  if (!version) continue;
  if (!seen.has(version)) seen.set(version, []);
  seen.get(version).push(sha);
}
const shared = [...seen.entries()].filter(([, shas]) => shas.length > 1);
assert.deepEqual(shared.map(([v, shas]) => v + ' on ' + shas.join(',')), [],
  'two merges that carry a version carry different ones: ' + JSON.stringify(shared.map(([v, shas]) => v + ' on ' + shas.join(','))));
console.log('PASS ' + carriers.length + ' version-carrying merges in the last ' + DEPTH + ', ' + seen.size + ' versions, none shared');
