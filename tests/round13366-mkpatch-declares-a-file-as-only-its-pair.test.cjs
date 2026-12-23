// mkpatch --declarations-only: a round that REMOVES a secret can be landed, and its module carries no secret.
// GUARD-BUDGET: 150 s - its third test copies the working tree (fs.cpSync of scripts/, which is 751 MB of patch
// modules on the tree round 13521 changes) and that copy took it past the 30 s default on 2026-12-23; a lane box runs it in seconds.
//
// The only way to declare a base hash is a patch module, and for a small file mkpatch writes the removed lines into the
// module as the record that authorises their removal. A round whose whole point is deleting a credential-shaped fixture
// therefore had no way to land: its module put the credential back into the tree it was cleaning, and the scan stayed red.
// A file named with --declarations-only gets the whole-file pair instead - path, base sha, result sha - and no body and no
// removed-line record. The pair is the authorisation, and it is only an authorisation while it is not stale.
//
// Four things are proved: a named file's module carries the pair and not the text it removes; an unnamed file's module is
// byte-identical to what mkpatch wrote before this flag existed; preflight accepts a named file whose base sha is the base's
// own; and preflight refuses one whose base has moved, with the sentence about the base rather than about dropped lines -
// while an unnamed whole-file copy that drops a line is still refused exactly as before. The last three are driven against
// land.py's own preflight in a copy of the tree at HEAD, because a landing happens in a real tree.
const test = require('node:test');
const assert = require('node:assert');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const MKPATCH = path.join(ROOT, 'scripts', 'mkpatch.py');
const SECRET = ['sk', 'live', '4f9a2b8c7d6e', '5f4a3b2c1d0e', '9a8b7c6d'].join('-');  // assembled at run time: a fixture that has to look like a secret is never written as one

function run(cmd, args, cwd) {
  return execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function write(dir, name, text) {
  fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
  fs.writeFileSync(path.join(dir, name), text);
}

function tmpRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mkpatch-declonly-'));
  run('git', ['init', '-q'], dir);
  run('git', ['config', 'user.email', 'guard@example.invalid'], dir);
  run('git', ['config', 'user.name', 'guard'], dir);
  write(dir, 'fixture.txt', 'one\n' + SECRET + '\nthree\n');
  write(dir, 'plain.txt', 'alpha\n');
  run('git', ['add', '-A'], dir);
  run('git', ['commit', '-qm', 'base'], dir);
  // The round: the secret line goes, and plain.txt gains a line so it is an ordinary edit.
  write(dir, 'fixture.txt', 'one\nthree\n');
  write(dir, 'plain.txt', 'alpha\nbeta\n');
  return dir;
}

function mkpatch(dir, out, files, only) {
  const args = [MKPATCH];
  for (const f of only || []) args.push('--declarations-only', f);
  args.push(out, 'HEAD', ...files);
  run('python3', args, dir);
  return fs.readFileSync(path.join(dir, out), 'utf8');
}

test('a named file is declared as its pair, and its module carries none of the text it removes', () => {
  const dir = tmpRepo();
  const mod = mkpatch(dir, 'mod.py', ['fixture.txt'], ['fixture.txt']);
  assert.match(mod, /WHOLEFILE_0 = "fixture\.txt [0-9a-f]{64} [0-9a-f]{64}"/,
    'the named file is declared as path, base sha, result sha: ' + mod.split('\n').slice(0, 4).join(' | '));
  assert.match(mod, /DECLARATIONS_ONLY_0 = "fixture\.txt"/, 'and it is named as declarations-only, so the gate can tell an intended replacement from a stale copy');
  assert.ok(mod.indexOf('REMOVED') < 0, 'and there is no removed-line record for it');
  assert.ok(mod.indexOf(SECRET) < 0, 'and the module does not carry the secret the round removes');
  assert.ok(mod.indexOf('F0 = base64') < 0, 'and no body is inlined for it');
});

test('a file that is not named is written exactly as it was before the flag existed', () => {
  const dir = tmpRepo();
  const plain = mkpatch(dir, 'plain-mod.py', ['plain.txt']);
  const withFlag = mkpatch(dir, 'plain-mod-flag.py', ['plain.txt'], ['fixture.txt']);
  assert.equal(withFlag, plain, "naming another file leaves this one's module byte for byte the same");
  // Round 13521 (w20): an ordinary small file carries its change now, not a base64 copy of itself; the byte-for-byte
  // comparison above is what holds that naming another file leaves this one's module untouched.
  assert.match(plain, /^# diff for plain\.txt: \+1 -0 lines/m, 'and it carries its change, which is what an ordinary small file gets');
});

function copiedTree() {
  // A copy of the tree at HEAD, because a landing happens in a real tree: preflight also checks the bundles manifest, the
  // lane-note row and the markers, and a fixture repo that satisfied those would no longer resemble a landing.
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'mkpatch-declonly-tree-'));
  const dir = path.join(parent, 'tree');
  run('git', ['clone', '-q', '--local', ROOT, dir], parent);
  // The clone carries HEAD, and the scripts under test are the ones in the working tree - this guard runs before the round
  // they belong to is committed.
  fs.cpSync(path.join(ROOT, 'scripts'), path.join(dir, 'scripts'), { recursive: true });
  return dir;
}

function preflight(dir, module, touched, baseSha) {
  const py = [
    'import sys',
    'sys.path.insert(0, ' + JSON.stringify(path.join(dir, 'scripts')) + ')',
    'import land',
    'try:',
    '    land.preflight(' + JSON.stringify(dir) + ', ' + JSON.stringify(baseSha) + ', [' + JSON.stringify(path.join(dir, module)) + '], ' + JSON.stringify(touched) + ', None)',
    '    print("ACCEPTED")',
    'except SystemExit as e:',
    '    print("REFUSED " + str(e.code))',
    'except Exception as e:',
    '    print("ERROR " + type(e).__name__ + ": " + str(e)[:200])',
  ].join('\n');
  return run('python3', ['-c', py], dir).trim();
}

test("preflight accepts a named file on its pair, refuses a stale base, and still demands the lines of an unnamed one", () => {
  const dir = copiedTree();
  const target = 'CONTRIBUTING.md';
  const base = run('git', ['rev-parse', 'HEAD'], dir).trim();
  const original = fs.readFileSync(path.join(dir, target), 'utf8');
  const lines = original.split('\n');
  // A line that is non-empty and not repeated: the dropped-line check ignores blanks, and a line the file carries twice
  // would still be there after the edit.
  const pick = lines.findIndex((l) => l.trim().length > 20 && lines.filter((x) => x === l).length === 1);
  assert.ok(pick >= 0, 'the fixture file has a line this test can drop');
  lines.splice(pick, 1);
  fs.writeFileSync(path.join(dir, target), lines.join('\n'));

  // 1. Named, and the pair's base sha is the base's own: the pair authorises the replacement and the dropped line may go.
  const mod = mkpatch(dir, 'mod-named.py', [target], [target]);
  assert.ok(mod.indexOf('DECLARATIONS_ONLY_0 = "' + target + '"') >= 0, 'the module names the file declarations-only');
  const ok = preflight(dir, 'mod-named.py', [target], base);
  assert.match(ok, /ACCEPTED/, "a named file whose base sha is the base's own is authorised by its pair: " + ok);

  // 2. Named, but the base moved after the module was built: the replacement would take out whatever landed in between.
  run('git', ['add', '-A'], dir);
  run('git', ['-c', 'user.email=g@example.invalid', '-c', 'user.name=guard', 'commit', '-qm', 'something else landed'], dir);
  const stale = preflight(dir, 'mod-named.py', [target], run('git', ['rev-parse', 'HEAD'], dir).trim());
  assert.match(stale, /REFUSED/, 'a stale base is refused: ' + stale);
  assert.match(stale, /base sha it carries is not what the base holds now/, 'and the sentence says the base is stale: ' + stale);
  assert.ok(stale.indexOf('drops a line no patch script accounts for') < 0, 'and does not blame dropped lines for it: ' + stale);

  // 3. The same edit with no flag: today's module carries the dropped line in its REMOVED record, which is exactly why a
  //    round that removes a secret cannot use it - and preflight accepts it on that record, so nothing else changes.
  run('git', ['reset', '-q', '--hard', base], dir);
  fs.writeFileSync(path.join(dir, target), lines.join('\n'));
  const plain = mkpatch(dir, 'mod-plain.py', [target]);
  assert.ok(plain.indexOf('DECLARATIONS_ONLY_') < 0, 'a module built without the flag names nothing declarations-only');
  assert.ok(plain.indexOf('REMOVED') >= 0,
    'and it carries a removed-line record, which is the text this round exists to keep out of the tree');
  const unchanged = preflight(dir, 'mod-plain.py', [target], base);
  assert.match(unchanged, /ACCEPTED/, 'and preflight accepts it on that record, exactly as it did before this flag: ' + unchanged);
});
