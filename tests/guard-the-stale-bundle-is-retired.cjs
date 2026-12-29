// GUARD-BUDGET: 60 s
// Round 155xx (w13), from main and w6's ad96497b: a re-apply must not carry a bundle the page no longer names.
// w6's commit carried app-1.d5cd120247.js (named by the manifest) and app-1.e325181bed.js (named by nothing), because the delete
// list is recomputed only from what the module declares absent - a bundle nobody declared can never enter it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'w13-stale-bundle-'));
const run = (cmd, args, opts) => execFileSync(cmd, args, Object.assign({ cwd: repo, encoding: 'utf8' }, opts || {}));

try {
  run('git', ['init', '-q', '.']);
  run('git', ['config', 'user.email', 'w13@example.invalid']);
  run('git', ['config', 'user.name', 'w13']);
  fs.writeFileSync(path.join(repo, 'app-1.aaaa1111.js'), 'base bundle\n');
  fs.writeFileSync(path.join(repo, 'app-1.bbbb2222.js'), 'stale bundle\n');
  fs.writeFileSync(path.join(repo, 'index.html'), '<script src="app-1.aaaa1111.js"></script>\n');
  run('git', ['add', '-A']);
  run('git', ['commit', '-qm', 'base']);
  const base = run('git', ['rev-parse', 'HEAD']).trim();

  const probe = (label) => execFileSync('python3', ['-c', `
import importlib.util, os
spec = importlib.util.spec_from_file_location('ds', os.path.join('tests', 'fixtures', 'delete-set.py'))
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
print(','.join(m.carry_declared_deletions(${JSON.stringify(repo)}, ${JSON.stringify(base)}, [], (), say=False)))
`], { cwd: root, encoding: 'utf8', timeout: 40000 }).trim();

  // 1. The round relinked: a new bundle in the tree, and the page names it. Both base bundles are now dead and must be retired.
  fs.writeFileSync(path.join(repo, 'app-1.cccc3333.js'), 'relinked\n');
  fs.writeFileSync(path.join(repo, 'index.html'), '<script src="app-1.cccc3333.js"></script>\n');
  const carried = probe().split(',').filter(Boolean).sort();
  assert.deepEqual(carried, ['app-1.aaaa1111.js', 'app-1.bbbb2222.js'],
    'a re-apply must retire every bundle the page no longer names, and w6 got a stale one carried: ' + JSON.stringify(carried));

  // 2. A bundle the page still names is not retired.
  fs.writeFileSync(path.join(repo, 'index.html'), '<script src="app-1.aaaa1111.js"></script><script src="app-1.cccc3333.js"></script>\n');
  const kept = probe().split(',').filter(Boolean).sort();
  assert.deepEqual(kept, ['app-1.bbbb2222.js'], 'a bundle the page still names is not retired: ' + JSON.stringify(kept));

  // 3. A round that writes no bundle of its own is handed no deletion it did not ask for.
  fs.unlinkSync(path.join(repo, 'app-1.cccc3333.js'));
  fs.writeFileSync(path.join(repo, 'index.html'), '<script src="app-1.aaaa1111.js"></script>\n');
  const none = probe().split(',').filter(Boolean);
  assert.deepEqual(none, [], 'a landing that touches no bundle is handed no bundle deletion: ' + JSON.stringify(none));
  console.log('ok - the stale bundle is retired');
} finally {
  fs.rmSync(repo, { recursive: true, force: true });
}
