// Round 12577 (worker 4), from main through w13's round: the prep printed no "patch <path>" line, so land.py reported every
// file as an undeclared base hash. A landing with no module at all is its own case and says so first.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const probe = `
import importlib.util, json, sys
sys.argv = ['land.py']
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(path.join(root, 'scripts', 'land.py'))})
m = importlib.util.module_from_spec(spec); m.__name__ = 'land'; spec.loader.exec_module(m)
print(json.dumps({
  'none': m.no_module_sentence([], {}),
  'empty': m.no_module_sentence(['scripts/patch-9999.py'], {}),
  'ok': m.no_module_sentence(['scripts/patch-9999.py'], {'a.txt': 'x' * 64}),
}))
`;
const out = execFileSync('python3', ['-c', probe], { encoding: 'utf8' });
const r = JSON.parse(out.trim().split('\n').pop());

assert.match(r.none, /no patch module was given/, 'a landing with no module says so: ' + r.none);
assert.match(r.none, /patch <path>/, 'and names the line the prep owes: ' + r.none);
assert.match(r.empty, /scripts\/patch-9999\.py/, 'an empty module names the module it read: ' + r.empty);
assert.equal(r.ok, '', 'and a landing whose module declares its files says nothing: ' + JSON.stringify(r.ok));
console.log('PASS a missing patch module is named as the cause, and a declared landing says nothing');
