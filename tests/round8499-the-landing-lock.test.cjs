// Round 8499 (worker 4), tooling: bundle landings are serialized on the server by a lock ref.
//
// Sixteen lanes rewriting index.html cannot all win that race. Tonight it cost worker 3 two rounds that applied cleanly
// and worker 11 two merges refused on a round that was already green. The lock is a ref, not a file, because creating a
// ref is one server-side operation that fails when the ref exists - proven by hand against this repository: the first
// create returned the ref, an immediate second create was refused 422, and the delete released it. A file in the working
// tree would be the same race the lock exists to remove.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const py = (expr) => JSON.parse(execFileSync('python3', ['-c',
  'import json, sys, datetime; sys.path.insert(0, "scripts"); import land; ' +
  'utc = datetime.timezone.utc; print(json.dumps(' + expr + '))'],
  { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());

// A lock older than the stale window is stale, and the age comes from the server's committer date, not the holder's
// clock. Round 8526: the window is read out of land.py rather than written here. It moved twice tonight - five minutes to
// ninety seconds, then a reclaim path added in front of it - and each move turned this guard red for a reason that said
// nothing about the lock. The boundary is tested against the constant itself: one second past it, and one second inside.
const NOW = 'datetime.datetime(2026,12,16,17,6,0,tzinfo=utc)';
const ago = (seconds) => '(datetime.datetime(2026,12,16,17,6,0,tzinfo=utc) - datetime.timedelta(seconds=' + seconds + ')).strftime("%Y-%m-%dT%H:%M:%SZ")';
assert.equal(py('land.lock_stale(' + ago('land.LOCK_MAX_AGE + 1') + ', now=' + NOW + ')'), true, 'one second past the window is stale');
assert.equal(py('land.lock_stale(' + ago('land.LOCK_MAX_AGE - 1') + ', now=' + NOW + ')'), false, 'one second inside it is not');
const window = py('land.LOCK_MAX_AGE');
assert.ok(Number.isFinite(window) && window > 0 && window <= 300, 'the window is a sane number of seconds, and no longer the five minutes it was: ' + window);
assert.equal(py('land.lock_stale("")'), false,
  'a missing date is not read as stale, so a broken lock cannot be broken by accident');
assert.equal(py('land.lock_stale("not-a-date")'), false, 'and neither is an unparseable one');

// What a waiting lane is told names the lock, the holder and the age.
const sentence = py('land.lock_sentence("worker 3", 42)');
assert.match(sentence, /refs\/locks\/land/, 'the sentence names the lock: ' + sentence);
assert.match(sentence, /42 s ago/, 'and how long it has been held: ' + sentence);
assert.match(sentence, /worker 3/, 'and who holds it: ' + sentence);
assert.match(py('land.lock_sentence("", 5)'), /a lane that did not name itself/,
  'and says so when the holder did not name itself');

// The wiring: the lock is taken once the token is in hand, before the first commit, and released however the call ends.
// Round 13025 (w4): these three used to match the acquire and the atexit by their exact argument lists, so they went red
// the day the acquire took root= and units= and the release became release_lock_phased - a call whose arguments changed,
// with the order this test exists to check still right. They ask the property now, not the spelling.
const source = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
const mainAt = source.indexOf('def main(');
const commitAt = source.indexOf('push_and_merge(args.', mainAt);
const acquireAt = source.lastIndexOf('acquire_lock(', commitAt);
assert.ok(mainAt > 0 && commitAt > mainAt && acquireAt > mainAt, 'the landing takes the lock inside main()');
assert.match(source, /atexit\.register\(release_\w+, tok\)/,
  'and registers a release however the call ends, including on a stop');
assert.ok(acquireAt < commitAt, 'the lock is taken before the first commit, not after it');
assert.match(source, /refs\/locks\/land/, 'and it is the ref, not a file in the working tree');
// The first landing under this lock could not release it: the URL carried the refs/ prefix that the POST body needs and
// the URL path must not, so the delete went to /git/refs/refs/locks/land, answered 422, and the lock stayed held.
assert.ok(!/git\/refs?\/refs\/locks/.test(source), 'no URL is built with the refs/ prefix in it');
// Round 8505: 8504 made the ref name overridable, so the URL form is derived rather than written out. The property that
// matters is unchanged: the URL never carries the refs/ prefix, and there is exactly one place that decides it.
assert.match(source, /LOCK_PATH = LOCK_REF\[5:\] if LOCK_REF\.startswith\('refs\/'\) else LOCK_REF/,
  'and the URL form of the ref is derived in one place, without the prefix');
assert.match(source, /released as this call reached for it/, 'a lock released between create and read is retaken, not fatal');
// A delete is not proof of a release: worker 11 saw a 422 against a ref that ls-remote could see. The release reads the
// ref back, and says so loudly when it is still there.
assert.match(source, /THE LOCK IS STILL HELD after the release call/, 'a release that did not take says so loudly');
assert.match(source, /the ref is gone/, 'and a release that took says the ref is gone, because it read it');
// Round 8526: and the reclaim rule from 8521, which runs before the stale check - our own branch's corpse is taken at
// once, another lane's lock is never ours to break however old it is, and an unnamed holder is not assumed to be ours.
assert.equal(py('land.own_corpse("w4-8499-lock", "w4-8499-lock")'), true, 'our own branch lock is ours to reclaim');
assert.equal(py('land.own_corpse("round9987", "w4-8499-lock")'), false, 'another lane lock is not, whatever its age');
assert.equal(py('land.own_corpse("", "w4-8499-lock")'), false, 'and an unnamed holder is not assumed to be ours');

console.log('round8499: the landing lock is a ref, goes stale at the window land.py declares, is reclaimed at once when it is our own branch, and is released however the call ends');
