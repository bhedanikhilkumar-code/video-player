// Round 14737 (lane w13), from w14's 14735: a bundle prep prints one "files" line per path, because the bundle's name is
// only known after the relink. parse_prep_output REPLACED on each line, so only the last path survived - the manifest was
// left out and the landing refused with "the tree's scripts/bundles.manifest does not match <base> and this round does not
// commit it". A prep that prints one line per path must arrive with every path.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');

function parse(text) {
  const script = `
import importlib.util, json
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
print(json.dumps(m.parse_prep_output(${JSON.stringify(text)})))
`;
  const file = path.join(os.tmpdir(), 'prepout-' + process.pid + '-' + Math.random().toString(16).slice(2) + '.py');
  fs.writeFileSync(file, script);
  try {
    return JSON.parse(execFileSync('python3', [file], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());
  } finally {
    fs.rmSync(file, { force: true });
  }
}

// one line per path, the way a bundle prep prints it
const one = parse(['base aaaa', 'files index.html', 'files scripts/bundles.manifest', 'files app-1.deadbeef01.js',
  'files tests/round1-a.test.cjs', 'delete app-1.cafebabe02.js', 'patch /tmp/p.js'].join('\n'));
assert.deepEqual(one.files, ['index.html', 'scripts/bundles.manifest', 'app-1.deadbeef01.js', 'tests/round1-a.test.cjs'],
  'every path the prep printed is in the plan, in the order it printed them: ' + JSON.stringify(one.files));
assert.deepEqual(one.delete, ['app-1.cafebabe02.js'], 'and the deletion is read the same way');

// and a single line with many paths still works
const many = parse(['base aaaa', 'files a.js b.js c.js', 'delete'].join('\n'));
assert.deepEqual(many.files, ['a.js', 'b.js', 'c.js'], 'a single files line with several paths still reads: ' + JSON.stringify(many.files));
assert.deepEqual(many.delete, [], 'an empty delete line means this round deletes nothing');

console.log('PASS a prep may print one files line per path');
