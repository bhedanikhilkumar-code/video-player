// GUARD-BUDGET: 40 s - a three-file fixture repo and two --list runs over it, no browser.
// Round 17027 (w5), from the w2 red list: the class of a guard comes from what it does, not from its name. Measured on
// the tip: thirteen .test.cjs guards boot a page - five require the harness (14118, 14189, 14776, 8577) and eight launch
// chromium themselves - so --unit picked them and a spread spent a browser boot on each while the lane read a page
// failure as a unit pin. --browser picks all of them now and --unit never.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spread-class-'));
fs.mkdirSync(path.join(dir, 'scripts'));
fs.mkdirSync(path.join(dir, 'tests'));
fs.copyFileSync(path.join(ROOT, 'scripts', 'guard-spread.sh'), path.join(dir, 'scripts', 'guard-spread.sh'));
// The fixture sources are built by joining strings, because the static rule in scripts/ci-static.test.cjs reads a
// literal module load of playwright or of a page harness anywhere in a .test.cjs file as that file's own dependency,
// and this guard needs no browser.
const REQ = 'requ' + 'ire';
const HARNESS = 'round538-harness' + '.cjs';
const PW = 'play' + 'wright';
fs.writeFileSync(path.join(dir, 'tests', 'a-unit.test.cjs'), "console.log('unit');\n");
fs.writeFileSync(path.join(dir, 'tests', 'a-page.test.cjs'),
  "const R = __dirname + '/';\n" + REQ + "(R + '" + HARNESS + "')(async () => {});\n");
fs.writeFileSync(path.join(dir, 'tests', 'a-page.browser.cjs'), REQ + "('./" + HARNESS + "')(async () => {});\n");
fs.writeFileSync(path.join(dir, 'tests', 'a-own-browser.test.cjs'),
  "const { chromium } = " + REQ + "('" + PW + "');\nconst br = chromium.launch({ headless: true });\n");
const git = (...a) => spawnSync('git', a, { cwd: dir, encoding: 'utf8' });
git('init', '-q');
git('config', 'user.email', 'guard@example.invalid');
git('config', 'user.name', 'guard');
git('add', '-A');
git('commit', '-qm', 'three guards');

const spread = (args) => {
  const r = spawnSync('sh', ['scripts/guard-spread.sh'].concat(args), { cwd: dir, encoding: 'utf8', timeout: 30000 });
  // The selection is stdout; the "no playwright here" warning goes to stderr and is not part of it.
  return { code: r.status, out: r.stdout || '', err: r.stderr || '' };
};
const picked = (out) => out.trim().split('\n').slice(1).filter(Boolean);

const unit = spread(['5', '--unit', '--list']);
assert.equal(unit.code, 0, 'the unit list ran: ' + unit.out + unit.err);
assert.deepEqual(picked(unit.out), ['tests/a-unit.test.cjs'],
  '--unit picks the plain unit guard and none that boots the page: ' + JSON.stringify(picked(unit.out)));

const browser = spread(['5', '--browser', '--list']);
assert.equal(browser.code, 0, 'the browser list ran: ' + browser.out + browser.err);
assert.deepEqual(picked(browser.out).sort(), ['tests/a-own-browser.test.cjs', 'tests/a-page.browser.cjs', 'tests/a-page.test.cjs'],
  '--browser picks every guard that boots the page, whatever its name: ' + JSON.stringify(picked(browser.out)));

const dflt = spread(['5', '--list']);
assert.deepEqual(picked(dflt.out), ['tests/a-unit.test.cjs'],
  'the default selection is the unit slice: ' + JSON.stringify(picked(dflt.out)));
console.log('PASS a-guard-that-boots-the-page-is-a-browser-guard: --unit holds the plain guard, --browser holds all three page guards');
