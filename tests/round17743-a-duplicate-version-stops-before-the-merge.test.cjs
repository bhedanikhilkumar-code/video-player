// Round 17743 (w4), from 17338's duplicate version: a landing stops when the version its commit carries is already published.
//
// Round 17338 was given v666.8 and merged carrying 665.4.0, which round 17326 had already published as v665.4 - so main gained a
// second commit under a version another merge owns, no tag could be cut for it, and the row it wrote reads like a missing tag.
// The check is made where the fact is: the version the commit actually carries, read after the commit exists and before the merge.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const code = 'import json, sys, importlib.util\n' +
  'spec = importlib.util.spec_from_file_location("land", sys.argv[1])\n' +
  'm = importlib.util.module_from_spec(spec)\n' +
  'spec.loader.exec_module(m)\n' +
  'print(json.dumps({\n' +
  '  "dup": m.duplicate_version_sentence("665.4.0", "v665.4", "abc123", "17326"),\n' +
  '  "dup_no_owner": m.duplicate_version_sentence("665.4.0", "v665.4", "abc123", None),\n' +
  '  "none": [m.duplicate_version_sentence("", "v665.4", "abc"), m.duplicate_version_sentence("665.4.0", None, "abc")]\n' +
  '}))\n';
const read = JSON.parse(execFileSync('python3', ['-c', code, path.join(ROOT, 'scripts', 'land.py')],
  { cwd: ROOT, encoding: 'utf8', timeout: 60000 }).trim().split('\n').pop());

assert.match(read.dup || '', /carries 665\.4\.0/, 'the refusal names the version the commit carries: ' + JSON.stringify(read.dup));
assert.match(read.dup || '', /v665\.4 is already published by round 17326/, 'and who published it first: ' + JSON.stringify(read.dup));
assert.match(read.dup || '', /no tag could be cut for it/, 'and what would be lost by merging anyway: ' + JSON.stringify(read.dup));
assert.doesNotMatch(read.dup_no_owner || '', /by round None/, 'an unknown owner is not printed as a round: ' + JSON.stringify(read.dup_no_owner));
assert.deepEqual(read.none, [null, null], 'and a landing with no version, or with no tag shape, is not refused: ' + JSON.stringify(read.none));

// a tooling round takes no version, so its commit carries the base's on purpose - the check must not refuse it
const tooling = JSON.parse(execFileSync('python3', ['-c',
  'import json, sys, importlib.util\n' +
  'spec = importlib.util.spec_from_file_location("land", sys.argv[1])\n' +
  'm = importlib.util.module_from_spec(spec)\n' +
  'spec.loader.exec_module(m)\n' +
  'print(json.dumps([m.declares_version(["scripts/land.py", "tests/x.test.cjs"]),\n' +
  '                  m.declares_version(["app-1.abcdef0123.js", "index.html", "package.json"])]))\n',
  path.join(ROOT, 'scripts', 'land.py')], { cwd: ROOT, encoding: 'utf8', timeout: 60000 }).trim().split('\n').pop());
assert.deepEqual(tooling, [false, true],
  'the duplicate check applies to a landing that publishes a version and not to a tooling round: ' + JSON.stringify(tooling));

const source = fs.readFileSync(path.join(ROOT, 'scripts', 'land.py'), 'utf8');
const count = (needle) => source.split(needle).length - 1;
assert.equal(count('_carried_ver = version_in_commit(tok, new_sha) if declares_version(args.files) else None'), 1,
  'the version the COMMIT carries is read once, after the commit exists, and only for a landing that publishes one');
assert.equal(count('stop(4, duplicate_version_sentence('), 1, 'and a published duplicate stops the landing before the merge');
assert.equal(count('def _carried_tag_commit(tok, tag):'), 1, 'the tag\'s own commit is resolved through the tag object');

const ledger = fs.readFileSync(path.join(ROOT, 'rounds', 'needs-tag.md'), 'utf8');
assert.match(ledger, /resolved \d{4}-\d\d-\d\d \(round \d+\): duplicate version, not a tag/,
  'and the row this class left behind says it is a duplicate version, not a missing tag');

console.log('PASS a landing whose commit carries an already-published version stops before the merge');
