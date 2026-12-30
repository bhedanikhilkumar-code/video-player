// GUARD-BUDGET: 60 s
// Round 155xx (w13), from main and w21's 15421: a deletion is already done only when the BASE does not have the path.
// The retry path dropped a delete target because the worktree lacked it, and the commit - built on the base - kept the file:
// "this commit still carries 1 file(s) it was told to delete".
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(!src.includes('_gone_already = [p for p in delete2 if not os.path.exists'),
  'the drop must not ask the worktree: a path the base has is a deletion the commit must carry');
assert.match(src, /_gone_already = \[p for p in delete2 if absent_at_base\(root, plan\['base'\], p\)\]/,
  'the drop asks whether the base being committed has the path');

const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'w13-absent-at-base-'));
try {
  const run = (cmd, args) => execFileSync(cmd, args, { cwd: repo, encoding: 'utf8' });
  run('git', ['init', '-q', '.']);
  run('git', ['config', 'user.email', 'w13@example.invalid']);
  run('git', ['config', 'user.name', 'w13']);
  fs.writeFileSync(path.join(repo, 'app-2.dce7af0ea7.js'), 'the bundle the base carries\n');
  fs.writeFileSync(path.join(repo, 'index.html'), '<script src="app-2.dce7af0ea7.js"></script>\n');
  run('git', ['add', '-A']);
  run('git', ['commit', '-qm', 'base']);
  const base = run('git', ['rev-parse', 'HEAD']).trim();
  fs.unlinkSync(path.join(repo, 'app-2.dce7af0ea7.js'));

  const probe = `
import os, types
m = types.ModuleType('land')
m.__file__ = os.path.join(os.getcwd(), 'scripts', 'land.py')
exec(compile(open(m.__file__, encoding='utf-8').read(), m.__file__, 'exec'), m.__dict__)
here = ${JSON.stringify(repo)}
base = ${JSON.stringify(base)}
assert m.absent_at_base(here, base, 'app-2.dce7af0ea7.js') is False, 'the base carries it, so this is a deletion to carry, not one already done'
assert m.absent_at_base(here, base, 'app-2.gone000000.js') is True, 'the base does not carry it, so the deletion is already done'
print('ok')
`;
  const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 40000 });
  assert.match(out, /ok/, 'the probe must complete');
  console.log('ok - a dropped deletion asks the base');
} finally {
  fs.rmSync(repo, { recursive: true, force: true });
}
