// Round 8960 (worker 4), tooling: a stack's rounds are cumulative, so a prep that resets to main wipes the round before it.
//
// w9's preps reset. A stack built from them would land round one and then throw it away, and nothing in the landing would say so -
// the commits would both exist and the first one's work would be gone from the second. The refusal is mechanical for the same reason
// the same-file refusal is: a rule that lives in a note is a rule the next lane in a hurry skips.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'stack8960-'));
const w = (n, b) => { const p = path.join(tmp, n); fs.writeFileSync(p, b); return p; };
const round = (n, extra) => w('r' + n + '.json', JSON.stringify(Object.assign({
  message_file: w('m' + n + '.txt', 'Round 90' + n + ': probe\n'),
  title_file: w('t' + n + '.txt', 'probe\n'),
  body_file: w('b' + n + '.txt', 'body\n'),
  files: ['docs/guard-discipline.md'],
}, extra)));

const BASE = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const run = (args) => {
  try {
    return { code: 0, text: execFileSync('python3', ['-B', 'scripts/land.py', '--branch', 'w4/probe-stack', '--base', BASE, '--no-prep', '--no-watch'].concat(args),
      { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }), stdio: ['ignore', 'pipe', 'pipe'] }) };
  } catch (e) { return { code: e.status, text: (e.stdout || '') + (e.stderr || '') }; }
};

let failed = 0;
const check = (name, fn) => {
  try { fn(); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); }
};

check('a round-two prep that resets is refused by name, with the reason', () => {
  const a = round(1, { prep: 'printf x' });
  const b = round(2, { prep: 'git fetch -q origin main && git reset --hard -q origin/main && printf y' });
  const r = run(['--stack', '--round', a, '--round', b]);
  assert.equal(r.code, 2, 'exit code: ' + r.code);
  assert.match(r.text, /round 2 of this stack has a prep that resets the tree/, r.text);
  assert.match(r.text, /cumulative/, r.text);
  assert.match(r.text, /land the rounds one at a time/, r.text);
});

check('a cumulative prep is not refused', () => {
  const a = round(3, { prep: 'printf x' });
  const b = round(4, { prep: 'printf y' });
  const r = run(['--stack', '--round', a, '--round', b]);
  assert.ok(!/prep that resets the tree/.test(r.text), 'a cumulative prep was refused: ' + r.text);
});

if (failed) { console.log(failed + ' check(s) failed'); process.exit(1); }
console.log('all checks passed');
