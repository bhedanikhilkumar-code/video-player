// GUARD-BUDGET: 15 s - measured 0.6 s in this box's own pool on 2026-12-30 (one python import and one resolve), plus margin.
// Round 16487 (w13), from main and w2: the round's own test can find the modules the landing resolved.
//
// The landing resolves every node_modules directory it needs and exports NODE_PATH to its children, but one path handed the round's
// tests the raw process environment instead. A round re-applied on a new tip then ran its test with no NODE_PATH at all, and a guard
// that requires playwright died with MODULE_NOT_FOUND inside a landing that had just resolved playwright for itself. w2 symlinked a
// node_modules directory outside the repo to get past it - a workaround for every lane to carry.
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const fs = require('node:fs');
const rule = path.join(ROOT, 'tests', 'fixtures', 'round-test-node-path.py');
assert.ok(fs.existsSync(rule), 'the node-path rule should be a committed module a guard can read: ' + rule);
const py = (env) => execFileSync('python3', ['-c', [
  'import importlib.util, json, os, sys',
  'spec = importlib.util.spec_from_file_location("rule", sys.argv[1])',
  'mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)',
  'out = mod.with_node_path(json.loads(sys.argv[2]), sys.argv[3])',
  'print(out.get("NODE_PATH") or "")',
].join('\n'), rule, JSON.stringify(env), ROOT], { encoding: 'utf8' }).trim();

const bare = py({});
assert.ok(bare, 'a test given no NODE_PATH should still be handed the directories the landing resolved, and it got nothing');
const dirs = bare.split(':');
assert.ok(dirs.length >= 1, 'the answer should name at least one directory, got ' + bare);

// And the module the guards actually need has to resolve through it: that is the failure w2 met.
const probe = execFileSync('node', ['-e', "console.log(require.resolve('playwright'))"], {
  encoding: 'utf8', env: { ...process.env, NODE_PATH: bare },
}).trim();
assert.ok(probe.includes('playwright'), 'playwright should resolve through the NODE_PATH the round test is handed, got ' + probe);

const kept = py({ NODE_PATH: '/tmp/definitely-not-a-real-node-modules' });
assert.ok(kept.split(':').includes('/tmp/definitely-not-a-real-node-modules'),
  'a caller that set its own NODE_PATH should keep it, and the answer was ' + kept);

console.log('round 16487: a round test is handed every node_modules directory the landing resolved, and playwright resolves through it');
