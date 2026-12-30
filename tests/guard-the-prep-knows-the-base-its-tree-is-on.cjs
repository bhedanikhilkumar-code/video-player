// GUARD-BUDGET: 60 s
// Round 155xx (w13), from main and w19: a prep was told the tip and never the base its own tree stands on, so its question about a retired
// bundle disagreed with the deletion check and the delete pair never formed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(src.includes("env['VP_TREE_BASE'] = _tree_base"),
  'the prep must be told the base its tree stands on, not only the tip');
assert.ok(src.includes("globals()['_ROOT'] = root"),
  'and the landing must hand that helper the repository it works in');

const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'w13-prep-base-'));
try {
  const run = (cmd, args) => execFileSync(cmd, args, { cwd: repo, encoding: 'utf8' });
  run('git', ['init', '-q', '.']);
  run('git', ['config', 'user.email', 'w13@example.invalid']);
  run('git', ['config', 'user.name', 'w13']);
  fs.writeFileSync(path.join(repo, 'index.html'), 'base\n');
  run('git', ['add', '-A']);
  run('git', ['commit', '-qm', 'base']);
  const head = run('git', ['rev-parse', 'HEAD']).trim();

  const probe = `
import os, types
m = types.ModuleType('land')
m.__file__ = os.path.join(os.getcwd(), 'scripts', 'land.py')
exec(compile(open(m.__file__, encoding='utf-8').read(), m.__file__, 'exec'), m.__dict__)
m._ROOT = ${JSON.stringify(repo)}
m.token = lambda *a, **k: 'x'
m.main_tip = lambda *a, **k: 'b' * 40
env = m.prep_env('Round 1: x', 'Round 1 (w13): x', {})
assert env.get('VP_BASE') == 'b' * 40, 'the tip is still handed over: %r' % (env.get('VP_BASE'),)
assert env.get('VP_TREE_BASE') == ${JSON.stringify(head)}, 'the tree base is the base the tree is on: %r' % (env.get('VP_TREE_BASE'),)
print('ok')
`;
  const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 40000 });
  assert.match(out, /ok/, 'the probe must complete');
  console.log('ok - the prep is told the base its tree is on');
} finally {
  fs.rmSync(repo, { recursive: true, force: true });
}
