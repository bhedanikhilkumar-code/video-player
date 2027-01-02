// Round 17713 (w4), from w21's second clobber of the day: a bundle rebuilt from a tree that is not the live tip drops
// whatever landed in between. Round 17537's fix was on main and gone by 17556 that way, and 17007/17018 were the same
// pattern. The bundle's name is the sha1 of its own content, so a stale tree rebuilds to a name the tip never had.
//
// Driven for real: a throwaway repository whose index.html names one bundle in its first commit and another in its second,
// so the same tree is on the base in one call and behind it in the next. The check has to accept the first and refuse the
// second by naming both names, and refuse a base that carries no bundle at all.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const SCRIPT = path.join(__dirname, '..', 'scripts', 'assert-base-bundle.sh');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'base-bundle-'));
const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8', timeout: 30000 }).trim();

const page = (bundle) => '<!doctype html><html><body><script src="' + bundle + '"></script></body></html>\n';
git('init', '-q', '.');
git('config', 'user.email', 'probe@example.invalid');
git('config', 'user.name', 'probe');
fs.writeFileSync(path.join(dir, 'index.html'), page('app-1.aaaaaaaaaa.js'));
git('add', 'index.html');
git('commit', '-qm', 'one bundle');
const first = git('rev-parse', 'HEAD');
fs.writeFileSync(path.join(dir, 'index.html'), page('app-1.bbbbbbbbbb.js'));
git('add', 'index.html');
git('commit', '-qm', 'another bundle');
const second = git('rev-parse', 'HEAD');

const run = (base) => spawnSync('sh', [SCRIPT, base, dir], { cwd: dir, encoding: 'utf8', timeout: 30000 });
const said = (r) => (r.stdout || '') + (r.stderr || '');

// 1. the tree is on the base: accepted, and the base's own date is printed
const onBase = run(second);
assert.equal(onBase.status, 0, 'a tree that carries the base\'s bundle is accepted: ' + said(onBase));
assert.match(said(onBase), /app-1\.bbbbbbbbbb\.js/, 'and it names the bundle it accepted: ' + said(onBase));
assert.match(said(onBase), /committed 20\d\d-\d\d-\d\d/, 'and prints when the base was committed: ' + said(onBase));

// 2. the tree is behind the base: refused, with both names in the sentence
const behind = run(first);
assert.equal(behind.status, 1, 'a tree whose bundle is not the base\'s is refused: ' + said(behind));
assert.match(said(behind), /app-1\.bbbbbbbbbb\.js/, 'the refusal names the tree\'s bundle: ' + said(behind));
assert.match(said(behind), /app-1\.aaaaaaaaaa\.js/, 'and the one the base carries: ' + said(behind));

// 3. a base that names no bundle is refused rather than passed
fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><html><body><script src="bundle.js"></script></body></html>\n');
git('add', 'index.html');
git('commit', '-qm', 'a page with no numbered bundle');
const none = git('rev-parse', 'HEAD');
git('checkout', '-q', second, '--', 'index.html');
const empty = run(none);
assert.equal(empty.status, 1, 'a base with no bundle is refused: ' + said(empty));
assert.match(said(empty), /names no app-1 bundle/, 'and says why: ' + said(empty));

fs.rmSync(dir, { recursive: true, force: true });
console.log('PASS a bundle rebuild is refused when the tree is not on the live tip, and accepted when it is');
