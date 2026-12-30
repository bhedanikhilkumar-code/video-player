// GUARD-BUDGET: 15 s - measured 5.5 s in this box's own pool on 2026-12-26, plus margin.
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

// Round 13120 (w4): this guard used to run the real land.py against the live tree. --check-only stops after the claim check,
// so that tree was the caller's: the run wrote a row into rounds/NUMBERS.md there, and with no token it sat on a live API call
// for 90 s. It runs in the fixture repo now (12818) - a repository of its own on origin/main, sharing objects, with the network
// stubbed - so the row it writes is the fixture's and no call leaves the box.
const { fixtureRepo } = require('./fixture-repo.cjs');
const fx = fixtureRepo();
const ROOT = fx.dir;
const base = fx.head;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'land8739-'));

let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

function land(patchPath, markersPath, files) {
  const args = ['scripts/land.py', '--branch', 'w6/land-preflight-test', '--base', base,
    '--message-file', path.join(tmp, 'msg.txt'), '--title-file', path.join(tmp, 'title.txt'),
    '--body-file', path.join(tmp, 'body.txt'), '--files', ...files, '--patch', patchPath, '--no-prep', '--check-only'];
  if (markersPath) args.push('--markers', markersPath);
  const r = spawnSync('python3', args, { cwd: ROOT, encoding: 'utf8', env: fx.env });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

const write = (name, text) => { const p = path.join(tmp, name); fs.writeFileSync(p, text); return p; };

fs.writeFileSync(path.join(tmp, 'msg.txt'), 'Round 8739: a preflight probe, not a landing\n');
fs.writeFileSync(path.join(tmp, 'title.txt'), 'Round 8739: a preflight probe, not a landing\n');
fs.writeFileSync(path.join(tmp, 'body.txt'), 'Round 8739: a preflight probe, not a landing\n');

// a file the landing touches that already exists in the base, and its real hash
const target = 'scripts/land.py';
const realHash = crypto.createHash('sha256')
  .update(spawnSync('git', ['cat-file', 'blob', base + ':' + target], { cwd: ROOT }).stdout).digest('hex');

// Round 13120 (w4): an EMPTY module is refused earlier and by a different sentence ("declares no base hash for any file"),
// so this one declares a file the landing does not touch. That leaves exactly the case this check is about: a module with
// declarations, none of them for the file the round writes.
const pkgHash = crypto.createHash('sha256')
  .update(spawnSync('git', ['cat-file', 'blob', base + ':package.json'], { cwd: ROOT }).stdout).digest('hex');
// Round 13120 (w4): a numbered landing writes its row into rounds/NUMBERS.md before the preflight, so the ledger is in the
// file list and its base hash has to be declared too - the gate says so by name. Every module below carries it, which leaves
// each check measuring the thing it names.
const ledgerHash = crypto.createHash('sha256')
  .update(spawnSync('git', ['cat-file', 'blob', base + ':rounds/NUMBERS.md'], { cwd: ROOT }).stdout).digest('hex');
const LEDGER_DECL = 'BASEFILE_9 = "rounds/NUMBERS.md ' + ledgerHash + '"\n';
const noDecl = write('patch-nodecl.py', 'BASEFILE_0 = "package.json ' + pkgHash + '"\n' + LEDGER_DECL);
const wrongDecl = write('patch-wrong.py', 'BASEFILE_0 = "' + target + ' ' + 'f'.repeat(64) + '"\n' + LEDGER_DECL);
const goodDecl = write('patch-good.py', 'BASEFILE_0 = "' + target + ' ' + realHash + '"\n' + LEDGER_DECL);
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
  // Round 13658 (w9-notes): the sentence moved. It used to read "written against a different scripts/land.py ... re-apply
  // the patch on a fresh fetch"; it now reads "the patch module writes scripts/land.py from a base that is not this tip: it
  // declares ffffffffffff, and the tip holds <sha>. <commit> changed it since ... Re-run the prep against this tip, or make
  // the module declare the base it is really applying to." The refusal, the file it names and the way out are the same; the
  // assertion asks for those, and adds the half round 13656 gave it - the commit that changed the file is named.
  assert.match(r.out, /the patch module writes scripts\/land\.py from a base that is not this tip/, r.out.slice(-400));
  assert.match(r.out, /changed it since/, 'the message should name the commit that changed the file: ' + r.out.slice(-400));
  assert.match(r.out, /Re-run the prep against this tip/, r.out.slice(-400));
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

fx.cleanup();
fs.rmSync(tmp, { recursive: true, force: true });
if (failed) { console.log('round 8739: ' + failed + ' failed'); process.exit(1); }
console.log('round 8739: PASS');
