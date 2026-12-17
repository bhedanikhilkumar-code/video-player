// Run with: node tests/round9207-a-bundle-goes-into-the-patch-as-a-declaration.test.cjs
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
  assert.ok(/BASEFILE_0 = "app-1\.0123456789\.js [0-9a-f]{64}"/.test(text), 'and its base hash is declared');
  assert.ok(!/base64\.b64decode\(r'''[A-Za-z0-9+\/=]{40,}/.test(text), 'the bundle body is not inlined');
  assert.ok(/base64\.b64decode/.test(text), 'the small file still carries its body, where the line audit runs');
  assert.ok(/REMOVED = /.test(text), 'and a removed-line record is written');
  assert.ok(/^two$/m.test(text), 'which carries the small file\'s removed line');
  assert.ok(!/var a = 1;/.test(text), 'and nothing from the bundle, whose change is covered by its hashes');
  // The module has to be a valid Python module for land.py to read.
  execFileSync('python3', ['-c', 'import ast,sys;ast.parse(open(sys.argv[1]).read())', out], { cwd: dir });

  console.log('PASS a bundle goes into the patch as a declaration: ' + text.split('\n').length + ' lines for a bundle plus a small file, ' +
    'no inlined bundle body, the small file still carrying its body and its removed line.');
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
