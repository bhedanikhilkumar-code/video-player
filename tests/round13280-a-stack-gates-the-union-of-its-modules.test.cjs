// GUARD-BUDGET: 30 s - measured 2.1 s alone. It builds a small repository and runs the real pre-push gate twice.
// Round 13280 (w4): a stack hands the gate one patch module per round, and the gate has to read all of them. This proves it
// two ways. First the composition: land.stack_patches() is the union and land.gate_patches() hands it to the gate, while a
// single-round landing still gets exactly its own list. Then the behaviour, on the real scripts/prepush-check.sh: a tree
// with two rounds' changes and ONE module is refused with "your worktree has changes this patch did not make" - the case
// that refused a three-round stack in seven seconds - and the same tree with BOTH modules is not.
//
// The fixture carries a copy of the scripts the gate itself runs, because it checks the repository it is pointed at for
// them. The exit code is not the assertion: the fixture has no tests tree, so the static rule stops the run either way.
// What is asserted is the refusal itself - once with one module, never with two - and that is the behaviour this round
// changes.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'round13280-'));

function git(...args) {
  return execFileSync('git', args, { cwd: tmp, encoding: 'utf8' }).trim();
}

function py(code, args) {
  return execFileSync('python3', ['-c', code].concat(args || []), { cwd: ROOT, encoding: 'utf8' }).trim();
}

const IMPORT = [
  'import importlib.util, json, sys',
  'spec = importlib.util.spec_from_file_location("land", "scripts/land.py")',
  'm = importlib.util.module_from_spec(spec)',
  'spec.loader.exec_module(m)',
].join('\n');

try {
  // 1. the composition
  const composed = JSON.parse(py(IMPORT + '\n' +
    'from types import SimpleNamespace\n' +
    'rounds = [{"patch": ["m-one.py"]}, {"patch": ["m-two.py"]}, {}]\n' +
    'print(json.dumps({"union": m.stack_patches(rounds),\n' +
    '                  "stack": m.gate_patches(SimpleNamespace(patch=["m-two.py"], gate_patch=["m-one.py", "m-two.py"])),\n' +
    '                  "single": m.gate_patches(SimpleNamespace(patch=["m-one.py"]))}))'));
  assert.deepEqual(composed.union, ['m-one.py', 'm-two.py'],
    'stack_patches must return every round\'s module in round order, got ' + JSON.stringify(composed.union));
  assert.deepEqual(composed.stack, ['m-one.py', 'm-two.py'],
    'the gate must be handed the union for a stack, got ' + JSON.stringify(composed.stack));
  assert.deepEqual(composed.single, ['m-one.py'],
    'a single-round landing must still be handed exactly its own list, got ' + JSON.stringify(composed.single));

  // 2. the behaviour, on the real gate
  fs.mkdirSync(path.join(tmp, 'scripts'), { recursive: true });
  fs.mkdirSync(path.join(tmp, 'rounds'), { recursive: true });
  for (const name of fs.readdirSync(path.join(ROOT, 'scripts'))) {
    if (/\.(sh|cjs|mjs)$/.test(name) || ['mkpatch.py', 'bundles.manifest', 'land-markers.txt'].includes(name)) {
      fs.copyFileSync(path.join(ROOT, 'scripts', name), path.join(tmp, 'scripts', name));
    }
  }
  for (const name of fs.readdirSync(ROOT)) {
    if (name === 'index.html' || name === 'package.json' || name === '.gitignore' || /^app-\d+\.[0-9a-f]{10}\.js$/.test(name)) {
      fs.copyFileSync(path.join(ROOT, name), path.join(tmp, name));
    }
  }
  if (fs.existsSync(path.join(ROOT, 'rounds', 'NUMBERS.md'))) {
    fs.copyFileSync(path.join(ROOT, 'rounds', 'NUMBERS.md'), path.join(tmp, 'rounds', 'NUMBERS.md'));
  }
  fs.writeFileSync(path.join(tmp, 'a.txt'), 'alpha\nbeta\n');
  fs.writeFileSync(path.join(tmp, 'b.txt'), 'one\ntwo\n');
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', '226649017+bhedanikhilkumar-code@users.noreply.github.com');
  git('config', 'user.name', 'bhedanikhilkumar-code');
  git('add', '-A');
  git('commit', '-qm', 'base');
  const base = git('rev-parse', 'HEAD');
  git('update-ref', 'refs/remotes/origin/main', base);
  // two rounds, two files, two modules: each module authors its own file and nothing else
  fs.writeFileSync(path.join(tmp, 'a.txt'), 'alpha\nBETA\n');
  execFileSync('python3', ['scripts/mkpatch.py', 'm-one.py', base, 'a.txt'], { cwd: tmp, encoding: 'utf8' });
  fs.writeFileSync(path.join(tmp, 'b.txt'), 'one\nTWO\n');
  execFileSync('python3', ['scripts/mkpatch.py', 'm-two.py', base, 'b.txt'], { cwd: tmp, encoding: 'utf8' });

  const gate = (...patches) => spawnSync('sh', ['scripts/prepush-check.sh', '--repo', tmp, '--ref', base].concat(patches),
    { cwd: tmp, encoding: 'utf8' });
  const refusals = (run) => ((run.stdout || '') + (run.stderr || '')).split('\n')
    .filter((l) => l.includes('changes this patch did not make')).length;

  const one = gate('m-one.py');
  assert.equal(refusals(one), 1,
    'the last module alone must be refused for the other round\'s file - that is the case this round fixes. Output: ' +
    ((one.stdout || '') + (one.stderr || '')).split('\n').filter((l) => l.trim()).slice(-6).join(' | '));
  assert.match((one.stdout || '') + (one.stderr || ''), /b\.txt/,
    'and the refusal must name the file the missing module authors');

  const both = gate('m-one.py', 'm-two.py');
  assert.equal(refusals(both), 0,
    'the union must clear the same refusal, got ' + refusals(both) + ' refusals. Output: ' +
    ((both.stdout || '') + (both.stderr || '')).split('\n').filter((l) => l.trim()).slice(-6).join(' | '));
  const out = (both.stdout || '') + (both.stderr || '');
  assert.match(out, /a\.txt is authorised by hash/, 'the first round\'s file is authorised by its own module');
  assert.match(out, /b\.txt is authorised by hash/, 'and the second round\'s file by its own');

  console.log('ok a stack gates the union of its modules: one module refuses the other round\'s file, both clear it, and a ' +
    'single round still gets exactly its own list');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
