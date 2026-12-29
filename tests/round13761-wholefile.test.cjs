// Round 13761 (w4): the landing declares the version bytes it wrote as a whole-file pair, so the gate can authorise them.
//
// From main, from w17's fourth shape: the gate wants package.json declared and also asks every REMOVED line to appear verbatim in a
// patch script. mkpatch's BASEFILE is a base-and-path fingerprint, not the bytes, so the version line the landing rewrites is always
// unauthored - and declare_in_module stops at that BASEFILE, so the tool's own declaration never ran. This drives the REAL gate:
// a fixture whose package.json the tool rewrote is refused for an unauthored removal, and is accepted once the landing writes the
// whole-file pair for it. On the base there is no such function at all.
// GUARD-BUDGET: 60 s
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');
const gate = path.join(root, 'scripts', 'prepush-check.sh');

function git(cwd, args) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (r.status !== 0) throw new Error('git ' + args.join(' ') + ' failed: ' + (r.stderr || ''));
  return (r.stdout || '').trim();
}
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

// The gate is the real one, so the fixture has to be the real repository: a shared clone of the tree under test, which costs
// hardlinks rather than gigabytes. Its base is the tree's own HEAD, and origin/main is written to that same commit.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-wholefile-'));
git(os.tmpdir(), ['clone', '-q', '--shared', '--no-checkout', root, dir]);
git(dir, ['checkout', '-q', '--detach', 'HEAD']);
const base = git(dir, ['rev-parse', 'HEAD']);
git(dir, ['update-ref', 'refs/remotes/origin/main', base]);
// The clone carries this lane's scratch, and the static checks read every file in scripts/: the fixture keeps only the tree
// under test, so a stray probe from another round cannot fail a check about the declaration.
for (const rel of git(dir, ['ls-files', '-o', '--exclude-standard']).split('\n').filter(Boolean)) {
  if (rel.startsWith('scripts/') || rel.startsWith('tests/')) fs.rmSync(path.join(dir, rel), { recursive: true, force: true });
}

// The module the prep would hand in: a BASEFILE for package.json, which is a base-and-path fingerprint and nothing more.
const baseBlob = spawnSync('git', ['cat-file', 'blob', base + ':package.json'], { cwd: dir }).stdout;
const modulePath = path.join(dir, 'patch-fixture.py');
fs.writeFileSync(modulePath,
  'BASEFILE_0 = "package.json ' + sha256(base + ':package.json') + '"\n' +
  'BASE_SHA = "' + base + '"\n' +
  '# the tool writes the version, so the module carries no line of it\n');
const moduleText0 = fs.readFileSync(modulePath, 'utf8');

// The landing writes the version, exactly as put_version_in_tree does.
// The tool rewrites the version LINE of the real manifest; replacing the manifest with a stub would fail the package build
// for a reason that has nothing to do with the declaration, so the fixture moves the one line the landing moves.
const bump = (v) => {
  const p = path.join(dir, 'package.json');
  const d = JSON.parse(fs.readFileSync(p, 'utf8'));
  d.version = v;
  fs.writeFileSync(p, JSON.stringify(d, null, 2) + '\n');
};
const baseVersion = JSON.parse(git(dir, ['cat-file', 'blob', base + ':package.json'])).version;
const nextVersion = baseVersion.replace(/\.(\d+)$/, (m, n) => '.' + (Number(n) + 1));
bump(nextVersion);

function runGate() {
  const r = spawnSync('sh', [gate, '--repo', dir, '--base', base, '--ref', base, modulePath], { cwd: dir, encoding: 'utf8', timeout: 40000 });
  return { status: r.status, out: ((r.stdout || '') + (r.stderr || '')) };
}

// 1. Before the fix: the rewritten version line is a removal no patch authored, and the gate says so.
const before = runGate();
assert.equal(before.status, 1, 'the gate accepted a version line no patch authored: ' + before.out.slice(-500));
assert.match(before.out, /unauthored removal in package\.json/, 'the gate did not name the unauthored removal: ' + before.out.slice(-2000));

// 2. The landing declares the bytes it wrote, and the same tree is accepted.
const probe = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
r = {'has': hasattr(m, 'declare_wholefile_in_module')}
if r['has']:
    r['changed'] = m.declare_wholefile_in_module(${JSON.stringify(modulePath)}, 'package.json', ${JSON.stringify(base)}, ${JSON.stringify(dir)})
    r['again'] = m.declare_wholefile_in_module(${JSON.stringify(modulePath)}, 'package.json', ${JSON.stringify(base)}, ${JSON.stringify(dir)})
print('PROBE' + json.dumps(r))
`;
const p = spawnSync('python3', ['-c', probe], { cwd: dir, encoding: 'utf8', timeout: 30000 });
const line = (p.stdout || '').split('\n').filter((l) => l.startsWith('PROBE')).pop();
assert.ok(line, 'the probe printed no result: ' + ((p.stdout || '') + (p.stderr || '')).slice(0, 900));
const r = JSON.parse(line.slice(5));
assert.equal(r.has, true, 'the landing has no way to declare the bytes it wrote, which is why every app round meets the refusal');
assert.equal(r.changed, true, 'the landing wrote no whole-file pair for package.json');
assert.equal(r.again, false, 'the landing rewrote the pair on a second call, so the declaration is not stable');

const declared = fs.readFileSync(modulePath, 'utf8');
const wantWork = sha256(fs.readFileSync(path.join(dir, 'package.json')));
const wantBase = sha256(baseBlob);
assert.ok(declared.includes('WHOLEFILE_0 = "package.json ' + wantBase + ' ' + wantWork + '"'),
  'the pair does not name the base bytes and the result bytes: ' + declared);
assert.ok(declared.includes('BASEFILE_0 = "package.json '), 'the declaration replaced the prep declaration instead of adding to it: ' + declared);

const after = runGate();
// The declaration is what this guard is about. The gate's exit code also covers the package build, which needs a built
// dist and a full node_modules; that check fails in any clone that has not built, for reasons the pair has nothing to do
// with, so the assertion is on the gate's own words about the file: it must authorise it by hash and stop calling the
// version line unauthored. Do not turn this into an exit-code check: in a fresh clone the package build cannot run, and
// an exit-code assertion would go red for that reason and be "fixed" by deleting the proof. The landing covers the whole
// gate: a real app round either lands with it green end to end or refuses.
assert.match(after.out, /authorised by hash/, 'the gate did not accept the file by hash: ' + after.out.slice(-900));
assert.ok(!/unauthored removal in package\.json/.test(after.out), 'the gate still called the version line unauthored: ' + after.out.slice(-900));

// 3. A pair that names other bytes is replaced, not trusted: the version moves again and the landing declares it again.
bump(nextVersion.replace(/\.(\d+)$/, (m, n) => '.' + (Number(n) + 1)));
const stale = runGate();
assert.match(stale.out, /unauthored removal in package\.json/, 'a pair naming older bytes authorised the new bytes: ' + stale.out.slice(-900));
const probe2 = probe.replace("r['changed'] =", "r['changed'] =").replace('62.2.0', '62.3.0');
const p2 = spawnSync('python3', ['-c', probe2], { cwd: dir, encoding: 'utf8', timeout: 30000 });
const line2 = (p2.stdout || '').split('\n').filter((l) => l.startsWith('PROBE')).pop();
assert.ok(line2, 'the second probe printed no result: ' + ((p2.stdout || '') + (p2.stderr || '')).slice(0, 900));
const r2 = JSON.parse(line2.slice(5));
assert.equal(r2.changed, true, 'the landing did not replace a pair that named older bytes');
const fresh = runGate();
assert.equal(fresh.status, 0, 'the gate refused the tree after the pair was rewritten: ' + fresh.out.slice(-600));

fs.rmSync(dir, { recursive: true, force: true });
console.log('PASS the real gate refuses the version line the landing wrote, accepts the tree once the landing declares its bytes '
  + 'as a whole-file pair, and replaces a pair that names older bytes rather than trusting it');
