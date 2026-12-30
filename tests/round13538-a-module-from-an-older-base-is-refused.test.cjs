// Round 13538 (w4): a patch module whose declared base is not what the tip holds is refused, and says which commit moved it.
//
// Round 13532's change to scripts/land.py was reverted by round 13533, which rewrote the same file from a base older than the
// merge in between. Every check passed, because a module's declared base and its result agree with each other and nothing
// compared the declared base with the tip. This drives the check itself on a real git repository: a file that changed after the
// module was written, the refusal naming it and the commit, and the case where the declaration is the tip and nothing is said.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');
const tmp = '/tmp/vp-revert-' + process.pid;
fs.mkdirSync(tmp, { recursive: true });
const git = (...args) => execFileSync('git', args, { cwd: tmp, encoding: 'utf8' }).trim();
git('init', '-q');
git('config', 'user.email', 'guard@example.invalid');
git('config', 'user.name', 'guard');
fs.writeFileSync(path.join(tmp, 'shared.js'), 'one\n');
git('add', 'shared.js');
git('commit', '-qm', 'the first version');
const first = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: tmp, encoding: 'utf8' }).trim();
fs.writeFileSync(path.join(tmp, 'shared.js'), 'two\n');
git('commit', '-qam', 'a later lane moves the same file');
const tip = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: tmp, encoding: 'utf8' }).trim();
const sha = (rev) => execFileSync('git', ['show', rev + ':shared.js'], { cwd: tmp }).toString();
const crypto = require('node:crypto');
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

const probe = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
stale = m.revert_refusal(${JSON.stringify(tmp)}, ${JSON.stringify(tip)}, {'shared.js': ${JSON.stringify(sha256(sha(first)))}})
fresh = m.revert_refusal(${JSON.stringify(tmp)}, ${JSON.stringify(tip)}, {'shared.js': ${JSON.stringify(sha256(sha(tip)))}})
sentence = m.revert_sentence(*stale[0]) if stale else ''
print('STALE ' + json.dumps(stale))
print('FRESH ' + json.dumps(fresh))
print('SENTENCE ' + json.dumps(sentence))
`;
const out = spawnSync('python3', ['-c', probe], { encoding: 'utf8', timeout: 60000, cwd: root });
const text = (out.stdout || '') + (out.stderr || '');
const line = (tag) => ((out.stdout || '').split('\n').filter((l) => l.startsWith(tag + ' ')).pop() || tag + ' null').slice(tag.length + 1);
const stale = JSON.parse(line('STALE'));
const fresh = JSON.parse(line('FRESH'));
const sentence = JSON.parse(line('SENTENCE'));

const rows = [];
try {
  // 1. The case that matters: a module written before the tip moved is refused, and the refusal names the file and the commit.
  assert.equal(stale.length, 1, 'the stale declaration is found: ' + JSON.stringify(stale) + ' :: ' + text.slice(-300));
  assert.equal(stale[0][0], 'shared.js', 'and it names the file: ' + JSON.stringify(stale[0]));
  assert.ok(/a later lane moves the same file/.test(stale[0][3]), 'and the commit that moved it: ' + JSON.stringify(stale[0][3]));
  assert.ok(/REFUSED/.test(sentence) && /shared\.js/.test(sentence), 'the sentence says what happened: ' + sentence);
  rows.push('a module built before the tip moved: ' + stale[0][3]);

  // 2. The case where it ACCEPTS: a declaration that matches the tip is not a refusal.
  assert.equal(fresh.length, 0, 'a declaration that matches the tip passes: ' + JSON.stringify(fresh));

  // 3. The check is wired into the landing, not only available: the call site refuses before a commit.
  const src = fs.readFileSync(land, 'utf8');
  assert.match(src, /if committing:\s*\n\s*for _rel, _declared, _now, _who in revert_refusal\(root, base, declared\):/,
    'the landing calls the check before it commits');
  rows.push('a declaration that matches the tip: accepted');
  rows.push('the call site: before the commit, and not in --gate-only');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log('PASS a module whose base is not the tip is refused, naming the file and the commit that moved it');
for (const row of rows) console.log('  ' + row);
