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

// A lock older than five minutes is stale, and the age comes from the server's committer date, not the holder's clock.
assert.equal(py('land.lock_stale("2026-12-16T17:00:00Z", now=datetime.datetime(2026,12,16,17,6,0,tzinfo=utc))'), true,
  'a six-minute-old lock is stale');
assert.equal(py('land.lock_stale("2026-12-16T17:04:00Z", now=datetime.datetime(2026,12,16,17,6,0,tzinfo=utc))'), false,
  'a two-minute-old lock is not');
assert.equal(py('land.lock_stale("2026-12-16T17:04:59Z", now=datetime.datetime(2026,12,16,17,6,0,tzinfo=utc))'), false,
  'and the boundary is the five minutes, not a guess');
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
const source = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.match(source, /acquire_lock\(tok, args\.branch\)/, 'the landing takes the lock');
assert.match(source, /atexit\.register\(release_lock, tok\)/, 'and releases it however the call ends, including on a stop');
assert.ok(source.indexOf('acquire_lock(tok, args.branch)') < source.indexOf('push_and_merge(args.base'),
  'the lock is taken before the first commit, not after it');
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
console.log('round8499: the landing lock is a ref, goes stale in five minutes, and is released however the call ends');
