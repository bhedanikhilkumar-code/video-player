// Round 12580 (worker 4), from main and four preps that each cost a lane a fire tonight: an index.html round that cannot
// fit one call, a bundle name taken from ls instead of index.html, and a deleted bundle mkpatch was never handed.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const script = path.join(root, 'scripts', 'prep-preflight.py');

function run(args, cwd) {
  try {
    return { code: 0, out: execFileSync('python3', [script].concat(args), { cwd: cwd || root, encoding: 'utf8' }) };
  } catch (e) {
    return { code: e.status, out: (e.stdout || '') + (e.stderr || '') };
  }
}

const oneCall = run(['--files', 'index.html']);
assert.equal(oneCall.code, 3, 'an index.html round without --with-load is refused: ' + oneCall.out);
assert.match(oneCall.out, /--with-load/, 'and names the flag it needs: ' + oneCall.out);

const stray = run(['--files', 'app-1.deadbeef01.js']);
assert.equal(stray.code, 3, 'a bundle index.html does not load is refused: ' + stray.out);
assert.match(stray.out, /never from ls/, 'and says where the name must come from: ' + stray.out);

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'preflight-'));
const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' });
git('init', '-q');
git('config', 'user.email', 'w4@example.invalid');
git('config', 'user.name', 'worker 4');
fs.writeFileSync(path.join(dir, 'index.html'), '<script src="app-1.55d077eb7f.js"></script>\n');
fs.writeFileSync(path.join(dir, 'app-1.55d077eb7f.js'), 'x\n');
fs.writeFileSync(path.join(dir, 'app-1.0123456789.js'), 'old\n');
git('add', '.');
git('commit', '-qm', 'base');
const base = git('rev-parse', 'HEAD').trim();
fs.rmSync(path.join(dir, 'app-1.0123456789.js'));
const undeclared = run(['--files', 'index.html', 'app-1.55d077eb7f.js', '--with-load', '--base', base], dir);
assert.equal(undeclared.code, 3, 'a deleted bundle mkpatch was not handed is refused: ' + undeclared.out);
assert.match(undeclared.out, /app-1\.0123456789\.js/, 'and names the bundle: ' + undeclared.out);

const declared = run(['--files', 'index.html', 'app-1.55d077eb7f.js', '--with-load', '--deleted', 'app-1.0123456789.js',
  '--base', base], dir);
assert.equal(declared.code, 0, 'and a round that declares its deletion passes: ' + declared.out);
assert.match(declared.out, /prep preflight: ok/, 'saying so: ' + declared.out);

console.log('PASS the prep preflight refuses what cannot work and passes what can');
