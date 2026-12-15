// Round 8739: land.py refuses a patch written against a file that has moved, and a tree that lost another lane's work.
//
// Round 9388 rewrote app-1 from a copy taken before round 8738 merged and took that change out of the tree, with every
// gate green on both sides: the gate proves a landing's own patch, and nothing proved that the tree still held the
// other lanes' merges. Two preflight checks close that. A patch must declare the base hash of every file it touches
// (BASEFILE_n = "<path> <sha256>", or a WHOLEFILE_n pair, which carries the same base), and the tree must still carry
// one marker per lane's most recent landing, listed in scripts/land-markers.txt.
//
// Asserted here, all through --check-only so nothing is committed: a patch with no base declaration for a file it
// touches is refused and the message names the file and the hash to declare; a patch whose declared base hash is wrong
// is refused and says the file moved; a tree missing a marker is refused and names the marker; and the real patch with
// the real marker list passes.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const base = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'land8739-'));

let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

function land(patchPath, markersPath, files) {
  const args = ['scripts/land.py', '--branch', 'w6/land-preflight-test', '--base', base,
    '--message-file', path.join(tmp, 'msg.txt'), '--title-file', path.join(tmp, 'title.txt'),
    '--body-file', path.join(tmp, 'body.txt'), '--files', ...files, '--patch', patchPath, '--check-only'];
  if (markersPath) args.push('--markers', markersPath);
  const r = spawnSync('python3', args, { cwd: ROOT, encoding: 'utf8' });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

const write = (name, text) => { const p = path.join(tmp, name); fs.writeFileSync(p, text); return p; };

fs.writeFileSync(path.join(tmp, 'msg.txt'), 'round 8739 preflight test\n');
fs.writeFileSync(path.join(tmp, 'title.txt'), 'round 8739 preflight test\n');
fs.writeFileSync(path.join(tmp, 'body.txt'), 'round 8739 preflight test\n');

// a file the landing touches that already exists in the base, and its real hash
const target = 'scripts/land.py';
const realHash = crypto.createHash('sha256')
  .update(spawnSync('git', ['cat-file', 'blob', base + ':' + target], { cwd: ROOT }).stdout).digest('hex');

const noDecl = write('patch-nodecl.py', '# no BASEFILE declaration at all\n');
const wrongDecl = write('patch-wrong.py', 'BASEFILE_0 = "' + target + ' ' + 'f'.repeat(64) + '"\n');
const goodDecl = write('patch-good.py', 'BASEFILE_0 = "' + target + ' ' + realHash + '"\n');
const badMarkers = write('markers-bad.txt', 'app-1.*.js marker-that-only-this-test-invented-8739\n');

check('a patch that does not declare the base hash of a file it touches is refused, and the message names the file and the hash', () => {
  const r = land(noDecl, null, [target]);
  assert.notEqual(r.code, 0, 'expected a refusal, got exit 0: ' + r.out.slice(-300));
  assert.match(r.out, /does not declare the base hash of scripts\/land\.py/, r.out.slice(-400));
  assert.ok(r.out.includes(realHash), 'the message should print the hash to declare');
});

check('a patch whose declared base hash is wrong is refused and says the file moved', () => {
  const r = land(wrongDecl, null, [target]);
  assert.notEqual(r.code, 0, 'expected a refusal, got exit 0: ' + r.out.slice(-300));
  assert.match(r.out, /written against a different scripts\/land\.py/, r.out.slice(-400));
  assert.match(r.out, /re-apply the patch on a fresh fetch/, r.out.slice(-400));
});

check('a tree that lost a lane marker is refused and the marker is named', () => {
  const r = land(goodDecl, badMarkers, [target]);
  assert.notEqual(r.code, 0, 'expected a refusal, got exit 0: ' + r.out.slice(-300));
  assert.match(r.out, /no longer carries 1 of 1 lane markers/, r.out.slice(-400));
  assert.match(r.out, /marker-that-only-this-test-invented-8739/, r.out.slice(-400));
});

check('the real patch with the real marker list passes the preflight', () => {
  const markers = path.join(ROOT, 'scripts/land-markers.txt');
  const r = land(goodDecl, markers, [target]);
  assert.equal(r.code, 0, 'expected exit 0, got ' + r.code + ': ' + r.out.slice(-400));
  assert.match(r.out, /preflight ok/, r.out.slice(-300));
  assert.match(r.out, /lane markers are present/, r.out.slice(-300));
});

check('the marker list carries one marker for each of the five lanes', () => {
  const lines = fs.readFileSync(path.join(ROOT, 'scripts/land-markers.txt'), 'utf8')
    .split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  assert.ok(lines.length >= 5, 'expected at least five markers, found ' + lines.length);
  for (const line of lines) assert.match(line, /^\S+ \S/, 'malformed marker line: ' + line);
});

fs.rmSync(tmp, { recursive: true, force: true });
if (failed) { console.log('round 8739: ' + failed + ' failed'); process.exit(1); }
console.log('round 8739: PASS');
