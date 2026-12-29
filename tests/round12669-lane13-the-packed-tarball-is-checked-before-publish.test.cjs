// Run with: node tests/round12669-lane13-the-packed-tarball-is-checked-before-publish.test.cjs
//
// Round 12669 (lane 13): the file-set and parity check ran only after npm publish, against a fresh registry download - and a
// published version is immutable, so a tarball that lost a file could be caught but not replaced. The same comparison now
// runs on the tarball npm just packed, before anything is published. Proved here with fixtures, not with a live publish:
// a tarball missing one file must stop, and a matching one must pass.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const CHECK = path.join(ROOT, 'scripts', 'check-packed-parity.sh');
const PUBLISH = path.join(ROOT, 'scripts', 'publish-release.sh');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'parity-'));

let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

function built(name) {
  const dir = path.join(tmp, name);
  fs.mkdirSync(path.join(dir, 'lang'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>\n');
  fs.writeFileSync(path.join(dir, 'lang', 'hi.js'), 'export default {};\n');
  return dir;
}
function pack(dir, out) {
  const stage = fs.mkdtempSync(path.join(tmp, 'stage-'));
  fs.cpSync(dir, path.join(stage, 'package'), { recursive: true });
  const r = spawnSync('tar', ['-czf', out, '-C', stage, 'package'], { encoding: 'utf8' });
  assert.equal(r.status, 0, 'the fixture tarball was not written: ' + r.stderr);
  fs.rmSync(stage, { recursive: true, force: true });
  return out;
}
const run = (builtDir, tarball) => {
  const r = spawnSync('bash', [CHECK, builtDir, tarball], { encoding: 'utf8' });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
};

check('the check exists', () => {
  assert.ok(fs.existsSync(CHECK), 'scripts/check-packed-parity.sh is not in the tree');
});

check('a tarball that matches its built directory passes', () => {
  const dir = built('good');
  const tgz = pack(dir, path.join(tmp, 'good.tgz'));
  const r = run(dir, tgz);
  assert.equal(r.code, 0, 'a matching tarball was refused: ' + r.out);
  assert.match(r.out, /matches/, 'and it says so: ' + r.out);
});

check('a tarball that lost a language pack is refused, and the missing file is named', () => {
  const dir = built('missing');
  const stripped = built('stripped');
  fs.rmSync(path.join(stripped, 'lang', 'hi.js'));
  const tgz = pack(stripped, path.join(tmp, 'missing.tgz'));
  const r = run(dir, tgz);
  assert.equal(r.code, 1, 'a tarball missing a file was not refused: ' + r.out);
  assert.match(r.out, /hi\.js/, 'the refusal names the file that is missing: ' + r.out);
  assert.match(r.out, /does not match/, 'and says the two disagree: ' + r.out);
});

check('a tarball that is not there is refused as a broken call, not passed', () => {
  const dir = built('absent');
  const r = run(dir, path.join(tmp, 'no-such.tgz'));
  assert.equal(r.code, 2, 'a missing tarball was treated as a pass: ' + r.out);
});

check('the publish script runs the check before it publishes, not only after', () => {
  const src = fs.readFileSync(PUBLISH, 'utf8');
  const call = src.indexOf('check-packed-parity.sh');
  // the command itself, not the words in a comment: the comment above the call names it too
  const publish = src.indexOf('npm publish ./dist/video-player');
  const registry = src.indexOf('registry-check');
  assert.ok(call > 0, 'the publish script never calls the check');
  assert.ok(publish > 0, 'the publish line was not found, so this ordering proves nothing');
  assert.ok(call < publish, 'the check runs after npm publish, which is the defect this round is about');
  assert.ok(registry > publish, 'the registry comparison must stay after the publish: it proves the registry holds what was published');
});

if (failed) process.exitCode = 1;
else console.log('PASS the packed tarball is compared with the built directory before anything is published.');
