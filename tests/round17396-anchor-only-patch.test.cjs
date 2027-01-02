// Round 17396 (w4): a module may say it replaces an anchor, and the landing checks that anchor instead of a whole-file hash.
//
// index.html moves every one or two minutes, so a module that patches one inline function could not declare the base hash of
// the whole file and still land in a busy fleet: 17363 died twice with "writes index.html from a base that is not this tip".
// The new declaration is ANCHORFILE_n = "<path> <text>": the landing asks whether that text is still in the tip, and a module
// whose anchor is gone is refused with its own sentence. This drives the landing's real functions, and it also pins that a
// stale BASEFILE is still refused, so the change cannot quietly drop the check it was carved out of.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.dirname(__dirname);
const mod = path.join(os.tmpdir(), 'anchor-probe-' + process.pid + '.py');
fs.writeFileSync(mod, 'ANCHORFILE_1 = "index.html function done(val) {"\n');

const py = `
import importlib.util, json, sys
spec = importlib.util.spec_from_file_location('landmod', sys.argv[1])
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
root, mod = sys.argv[2], sys.argv[3]
out = {}
out['declared'] = m._declared_anchors([mod])
out['present'] = m._anchor_present(root, 'HEAD', 'index.html', 'function done(val) {')
out['absent'] = m._anchor_present(root, 'HEAD', 'index.html', 'no such anchor text 12345')
out['refused'] = m.anchor_refusal(root, 'HEAD', {'index.html': 'no such anchor text 12345'})
out['accepted'] = m.anchor_refusal(root, 'HEAD', {'index.html': 'function done(val) {'})
out['stale_basefile'] = m.revert_refusal(root, 'HEAD', {'index.html': '0' * 64})
out['sentence'] = m.anchor_gone_sentence('index.html', 'no such anchor text 12345', 'HEAD')
print(json.dumps(out))
`;
const raw = execFileSync('python3', ['-c', py, path.join(ROOT, 'scripts', 'land.py'), ROOT, mod], { encoding: 'utf8' });
const r = JSON.parse(raw.trim().split('\n').pop());

assert.equal(r.declared['index.html'], 'function done(val) {', 'the anchor declaration is read off the module: ' + JSON.stringify(r.declared));
assert.equal(r.present, true, 'an anchor the tip carries is found');
assert.equal(r.absent, false, 'an anchor the tip does not carry is not found');
assert.equal(r.refused.length, 1, 'a gone anchor is refused: ' + JSON.stringify(r.refused));
assert.equal(r.accepted.length, 0, 'a present anchor is accepted: ' + JSON.stringify(r.accepted));
assert.equal(r.stale_basefile.length, 1, 'a stale BASEFILE is still refused, so the old check is intact');
assert.match(r.sentence, /REFUSED/);
assert.match(r.sentence, /anchor/);
console.log('PASS an anchor declaration is checked against the tip, a gone anchor is refused, and a stale BASEFILE still is');
