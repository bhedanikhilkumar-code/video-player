// GUARD-BUDGET: 30 s
// Round 14908 (w13), from main and the rate: one lock acquisition merges the PRs that are already green against this tip.
//
// The lock is the fleet's serial point: every landing waits for it, holds it for one merge, and the next lane waits again. A
// lane holding it can merge the PRs whose gate was proved against the tip it now holds - and it merges ONLY that: a tag, a
// release and a ledger row belong to the lane that owns the round, because two places cutting a tag is how a version is spent
// twice.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');

const TIP = 'a'.repeat(40);
const OTHER = 'b'.repeat(40);
const pulls = [
  { number: 1, body: 'round one\n\ngate-green: ' + TIP, head: { sha: 'c1' } },
  { number: 2, body: 'round two\n\ngate-green: ' + TIP, head: { sha: 'c2' } },
  { number: 3, body: 'round three\n\ngate-green: ' + TIP, head: { sha: 'c3' } },
  { number: 4, body: 'round four\n\ngate-green: ' + OTHER, head: { sha: 'c4' } }
];
const driver = [
  'import json, sys',
  'sys.path.insert(0, ' + JSON.stringify(path.join(ROOT, 'scripts')) + ')',
  'import land',
  'pulls = json.loads(sys.argv[1])',
  'merged = []',
  'def api(method, path, body=None, tok=None, quiet=False):',
  "    if method == 'GET' and '/pulls?state=open' in path:",
  '        return pulls',
  "    if method == 'POST' and '/merge' in path:",
  "        n = path.split('/pulls/')[1].split('/merge')[0]",
  '        merged.append(n)',
  "        return {'merged': True, 'sha': 'tip-after-' + n}",
  '    return {}',
  'land.api = api',
  'got = land.merge_train("tok", sys.argv[2], already=[1], limit=3)',
  "print('MERGED ' + json.dumps(merged))",
  ''
].join('\n');
const out = execFileSync('python3', ['-c', driver, JSON.stringify(pulls), TIP], { encoding: 'utf8' });
const merged = JSON.parse((out.match(/MERGED (\[.*\])/) || [])[1] || 'null');
assert.ok(merged, 'the probe should say which PRs it merged: ' + out.trim());
assert.deepEqual(merged, ['2', '3'],
  'the train merges the PRs green against this tip, skips the one already merged and the one green against another commit: '
  + out.trim());
console.log('ok - the train merges the green PRs once each, and leaves the stale one');
