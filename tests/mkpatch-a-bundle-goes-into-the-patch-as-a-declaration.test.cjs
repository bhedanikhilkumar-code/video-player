// Run with: node tests/mkpatch-a-bundle-goes-into-the-patch-as-a-declaration.test.cjs
//
// A lane that edits one line of an app-*.js used to inline the whole bundle into its patch module as base64 - an 11 MB
// file became a 16 MB module - and the gate's line audit then read that inline copy of a file it had already been told
// the hash of. Measured 2026-12-16: the same landing never returned a verdict in 105 s with the bodies inline and took
// about 75 s with declarations only ("gate OK - 10 OK lines"). This holds the rule in the tool that writes the module.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mkpatch-'));
try {
  // A stand-in bundle: the name pattern is what marks it, and it is small here so the test stays fast.
  const bundle = 'app-1.0123456789.js';
  fs.writeFileSync(path.join(dir, bundle), 'var a = 1;\n');
  fs.writeFileSync(path.join(dir, 'small.txt'), 'one\ntwo\n');
  fs.writeFileSync(path.join(dir, 'base-small.txt'), 'one\n');
  execFileSync('git', ['init', '-q'], { cwd: dir });
  execFileSync('git', ['add', '-A'], { cwd: dir });
  execFileSync('git', ['-c', 'user.email=t@example.com', '-c', 'user.name=t', 'commit', '-qm', 'base'], { cwd: dir });
  const base = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: dir, encoding: 'utf8' }).trim();
  // The round's change: the bundle grows, the small file changes.
  fs.writeFileSync(path.join(dir, bundle), 'var a = 2;\n');
  fs.writeFileSync(path.join(dir, 'small.txt'), 'one\nthree\n');
  const out = path.join(dir, 'patch.py');
  execFileSync('python3', [path.join(root, 'scripts/mkpatch.py'), out, base, bundle, 'small.txt'], { cwd: dir, encoding: 'utf8' });

  const text = fs.readFileSync(out, 'utf8');
  assert.ok(new RegExp('WHOLEFILE_0 = "' + bundle.replace('.', '\\.') + ' [0-9a-f]{64} [0-9a-f]{64}"').test(text),
    'the bundle is declared by its two hashes');
  // Round NUMBER (w16): mkpatch declares the base hash inside WHOLEFILE_0 now - the first hash is the base file, the
// second the new one - and the separate BASEFILE_ line is gone. The rule this guard exists for is unchanged: the
// base hash has to be declared, or a patch can be applied to a bundle it was not written against. It is checked
// against the base file's own bytes now rather than by matching a constant name that has moved once already.
const baseHash = require('node:crypto').createHash('sha256')
  .update(execFileSync('git', ['show', 'HEAD:' + bundle], { cwd: dir })).digest('hex');
assert.ok(new RegExp('WHOLEFILE_0 = "' + bundle.replace('.', '\\.') + ' ' + baseHash + ' [0-9a-f]{64}"').test(text),
  'and its base hash is declared, checked against the base file\'s own bytes (' + baseHash.slice(0, 8) + ')');
  assert.ok(!/base64\.b64decode\(r'''[A-Za-z0-9+\/=]{40,}/.test(text), 'the bundle body is not inlined');
  // Round 13521 (w20): the small file used to carry its whole content as a base64 body. Nothing reads a body - land.py
  // builds the commit from the worktree and the gate reads the declarations - so what it carries now is its change, the
  // diff, which is what a reviewer opens the module for and what costs kilobytes instead of the size of the file.
  assert.ok(!/base64\.b64decode/.test(text), 'no body is inlined, for the bundle or for the small file');
  assert.ok(/# diff for small\.txt: \+1 -1 lines/.test(text), 'the small file carries its change, counted in its own header');
  assert.ok(/^# -two$/m.test(text) && /^# \+three$/m.test(text), 'which shows the line it took out and the line it put in');
  assert.ok(/REMOVED = /.test(text), 'and a removed-line record is written');
  assert.ok(/^two$/m.test(text), 'which carries the small file\'s removed line');
  assert.ok(!/var a = 1;/.test(text), 'and nothing from the bundle, whose change is covered by its hashes');
  // The module has to be a valid Python module for land.py to read.
  execFileSync('python3', ['-c', 'import ast,sys;ast.parse(open(sys.argv[1]).read())', out], { cwd: dir });

  console.log('PASS a bundle goes into the patch as a declaration: ' + text.split('\n').length + ' lines for a bundle plus a small file, ' +
    'no inlined bundle body, the small file carrying its change and its removed line.');
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
