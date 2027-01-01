// Round 17423 (w4): a path a module declares by an anchor is declared, so the base-hash pre-flight does not ask it for a hash.
//
// 17396 added the anchor check, but the pre-flight that asks every touched file for its base hash read only BASEFILE_n and
// WHOLEFILE_n: a module that named index.html's base as an anchor was still refused with "the patch does not declare the base
// hash of index.html". This drives the landing's own predicate, and it also pins that a path with no declaration of any kind is
// still not declared, so the loop's refusal keeps its teeth.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.dirname(__dirname);
const withAnchor = path.join(os.tmpdir(), 'anchor-decl-' + process.pid + '.py');
const withoutAnchor = path.join(os.tmpdir(), 'anchor-none-' + process.pid + '.py');
fs.writeFileSync(withAnchor, 'ANCHORFILE_1 = "index.html function done(val) {"\n');
fs.writeFileSync(withoutAnchor, 'BASEFILE_1 = "package.json 00"\n');

const py = `
import importlib.util, json, sys
spec = importlib.util.spec_from_file_location('landmod', sys.argv[1])
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
a, b = sys.argv[2], sys.argv[3]
out = {}
out['anchored'] = m._declared_by_anchor([a], 'index.html')
out['anchored_dotted'] = m._declared_by_anchor([a], './index.html')
out['other_path'] = m._declared_by_anchor([a], 'package.json')
out['no_declaration'] = m._declared_by_anchor([b], 'index.html')
out['empty'] = m._declared_by_anchor([], 'index.html')
print(json.dumps(out))
`;
const raw = execFileSync('python3', ['-c', py, path.join(ROOT, 'scripts', 'land.py'), withAnchor, withoutAnchor], { encoding: 'utf8' });
const r = JSON.parse(raw.trim().split('\n').pop());

assert.equal(r.anchored, true, 'an anchored path is declared');
assert.equal(r.anchored_dotted, true, 'the comparison is normalised, so ./index.html is the same path');
assert.equal(r.other_path, false, 'a path the module does not anchor is not declared by it');
assert.equal(r.no_declaration, false, 'a module with no anchor for the path does not declare it');
assert.equal(r.empty, false, 'no modules means nothing is declared');

const src = fs.readFileSync(path.join(ROOT, 'scripts', 'land.py'), 'utf8');
assert.ok(src.includes('_declared_by_anchor(patches, path)'),
  'the base-hash loop consults the predicate, so the declaration reaches the check that refused it');
console.log('PASS an anchor declaration counts as declared, and a path with no declaration still does not');
