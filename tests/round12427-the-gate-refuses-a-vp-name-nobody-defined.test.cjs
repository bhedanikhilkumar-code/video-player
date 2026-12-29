// Round 12427 (worker 4), from main and w19: 12414 renamed fourteen call sites to vpAddedSince12414, and the helper that exists
// is vpAddedSincePEND - every one of those undos threw a ReferenceError. w19's check finds that; this proves the GATE runs it, and
// that the check answers NO on a tree that has the defect rather than only OK on the tree that does not.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const gate = fs.readFileSync(path.join(root, 'scripts', 'prepush-check.sh'), 'utf8');

// The wiring: the gate runs the check by its own name, the way it runs check-bundles and the raw-store sample check.
assert.match(gate, /^VP_IDENT=scripts\/check-vp-identifiers\.cjs$/m, 'the gate names the check');
assert.match(gate, /node "\$VP_IDENT" \./, 'and runs it against the tree it is gating');
assert.match(gate, /no "NO - every vp\* name the bundle calls has a definition/, 'and refuses the tree when it answers NO');

// The check's own verdict, on a tree that has the defect and on one that does not.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vpident-'));
fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
fs.copyFileSync(path.join(root, 'scripts', 'check-vp-identifiers.cjs'), path.join(dir, 'scripts', 'check-vp-identifiers.cjs'));
// Round 13117 (w13): the check grew a require of ../tests/page-source.cjs, so a fixture that copies only the check now
// dies on module resolution before it can answer about anything. The fixture carries what the check reads.
fs.mkdirSync(path.join(dir, 'tests'), { recursive: true });
fs.copyFileSync(path.join(root, 'tests', 'page-source.cjs'), path.join(dir, 'tests', 'page-source.cjs'));
const broken = path.join(dir, 'broken');
fs.mkdirSync(broken, { recursive: true });
fs.writeFileSync(path.join(broken, 'index.html'), '<script src="app-1.aaaaaaaaaa.js"></script>\n');
fs.writeFileSync(path.join(broken, 'app-1.aaaaaaaaaa.js'), 'function vpGood(){ return 1; }\nfunction undo(){ vpGood(); vpNope(); }\n');
const bad = spawnSync('node', [path.join(dir, 'scripts', 'check-vp-identifiers.cjs'), broken], { encoding: 'utf8' });
assert.notEqual(bad.status, 0, 'the check refuses a call to a name nobody defines: ' + (bad.stdout || bad.stderr));
assert.match((bad.stdout || '') + (bad.stderr || ''), /vpNope/, 'and names it: ' + (bad.stdout || bad.stderr).trim());
const fine = path.join(dir, 'fine');
fs.mkdirSync(fine, { recursive: true });
fs.writeFileSync(path.join(fine, 'index.html'), '<script src="app-1.aaaaaaaaaa.js"></script>\n');
fs.writeFileSync(path.join(fine, 'app-1.aaaaaaaaaa.js'), 'function vpGood(){ return 1; }\nfunction undo(){ vpGood(); }\n');
const good = spawnSync('node', [path.join(dir, 'scripts', 'check-vp-identifiers.cjs'), fine], { encoding: 'utf8' });
assert.equal(good.status, 0, 'and passes a tree whose calls all have definitions: ' + (good.stdout || good.stderr));

console.log('PASS the gate runs the vp* identifier check, and the check answers NO on a call nobody defined');
