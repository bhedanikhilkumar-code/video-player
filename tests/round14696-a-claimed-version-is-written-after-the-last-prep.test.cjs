// Round 14696 (lane w13), from main, w17 and three app merges that landed without a tag (14439, 14639, 14678 - 107.4
// twice, and 14439 before it): the version is written after the LAST prep, and that write only ran when the LANDING had
// allocated the version. A version a ref named - the ordinary case - was never written after the re-prep, so a round whose
// prep resets package.json merged carrying its base's version: no tag, no Release, and a round nobody could release,
// reported as landed.
//
// The branch below is the one that decides, driven directly: a claimed version the tree does not carry is written, whichever
// way it was claimed; a tree that already carries it is left alone and says nothing.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');

function decide(claimed, allocated, have) {
  const script = `
import importlib.util, json
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
m._CLAIMED_VERSION = ${claimed === null ? 'None' : JSON.stringify(claimed)}
m._ALLOCATED_VERSION = ${allocated === null ? 'None' : JSON.stringify(allocated)}
m.version_in_tree = lambda root: ${JSON.stringify(have)}
m.put_version_in_tree = lambda root, base: 'package.json'
print(json.dumps(m.reestablish_version_after_prep('.', 'HEAD', ['index.html'])))
`;
  const file = path.join(os.tmpdir(), 'ver-' + process.pid + '-' + Math.random().toString(16).slice(2) + '.py');
  fs.writeFileSync(file, script);
  try {
    return JSON.parse(execFileSync('python3', [file], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());
  } finally {
    fs.rmSync(file, { force: true });
  }
}

// a version a REF named, and the tree lost it in the re-prep: it is written again
assert.equal(decide('v107.4', null, '107.3.0'), 'package.json',
  'a claimed version the tree does not carry is written after the last prep, even when a ref named it');

// a version the LANDING allocated: unchanged behaviour
assert.equal(decide('v107.4', 'v107.4', '107.3.0'), 'package.json',
  'an allocated version the tree does not carry is written');

// the tree already carries it: nothing to write, nothing to say
assert.equal(decide('v107.4', null, '107.4.0'), null,
  'a tree that already carries the claimed version is left alone');

// a round that claims no version writes none
assert.equal(decide(null, null, '107.3.0'), null,
  'a round that claims no version carries its base version');

console.log('PASS a claimed version is written after the last prep');
