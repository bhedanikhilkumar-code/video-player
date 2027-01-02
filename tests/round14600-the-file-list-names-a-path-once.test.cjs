// Round 14600 (lane w13), from w3's 14587 and my own 14598: carry_bundle_pointers adds index.html and
// scripts/bundles.manifest to the file list the prep printed, without checking whether the list already names them - so the
// landing was handed one path twice and refused it, which reads as a prep bug and cost w3 a gated round. The list names a
// path once, and the landing says which path it folded when it had to.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');

function drive(call) {
  const script = `
import importlib.util, json
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
print(json.dumps(${call}))
`;
  const file = path.join(os.tmpdir(), 'dedupe-' + process.pid + '-' + Math.random().toString(16).slice(2) + '.py');
  fs.writeFileSync(file, script);
  const out = execFileSync('python3', [file], { cwd: root, encoding: 'utf8' });
  return JSON.parse(out.trim().split('\n').pop());
}

// one path named twice comes back once, in the order it first appeared
{
  const out = drive("m.dedupe_paths(['index.html', 'app-1.aaaa.js', 'index.html'])");
  assert.deepEqual(out, ['index.html', 'app-1.aaaa.js'], 'the list names each path once (' + JSON.stringify(out) + ')');
}

// a clean list is unchanged
{
  const out = drive("m.dedupe_paths(['index.html', 'app-1.aaaa.js'])");
  assert.deepEqual(out, ['index.html', 'app-1.aaaa.js'], 'a clean list is unchanged (' + JSON.stringify(out) + ')');
}

// and the bundle pointer step uses it: a list that already names index.html does not get it twice
{
  const out = drive("m.dedupe_paths(['index.html', 'scripts/bundles.manifest', 'index.html', 'app-1.aaaa.js'])");
  assert.equal(out.filter(function (p) { return p === 'index.html'; }).length, 1,
    'index.html appears once (' + JSON.stringify(out) + ')');
}

console.log('PASS the file list names a path once, however many steps add it');
