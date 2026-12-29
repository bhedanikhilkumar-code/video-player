// Round 11320 (worker 4), from main and w10. A landing committed the rounds/NUMBERS.md snapshot its prep had taken, so it
// deleted every row that landed between that snapshot and its own commit: on 2026-12-18 main's ledger was missing 62 rows
// for rounds that had landed, five of them this lane's own. The same hole wrote a row under a number the allocator had
// guessed before the round claimed its own, so a row could carry a number its landing never took.
//
// land.py writes the ledger from the tip now: the tip's rows are the floor, the worktree's extra rows are kept on top, and
// this round's row goes in with the number the round claimed. This guard hands it a stale worktree - the shape a prep
// leaves behind - and reads the file it wrote. The ledger is restored in a finally block.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const LEDGER = path.join(root, 'rounds', 'NUMBERS.md');
const original = fs.readFileSync(LEDGER, 'utf8');
const tip = execFileSync('git', ['show', 'origin/main:rounds/NUMBERS.md'], { cwd: root, encoding: 'utf8' });
const tipRows = tip.split('\n').filter((l) => /^\| \d+ \|/.test(l));
const victim = tipRows[tipRows.length - 1];
const victimNumber = victim.split('|')[1].trim();
const NUMBER = '99104';

const py = (body) => {
  const file = path.join(os.tmpdir(), 'union-' + process.pid + '-' + body.length + '.py');
  fs.writeFileSync(file, `
import sys, json, importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
${body}
`);
  const out = execFileSync('python3', [file], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) });
  return JSON.parse(out.trim().split('\n').filter((l) => l.trim().startsWith('{')).pop());
};

try {
  const stale = original.split('\n').filter((l) => l !== victim).join('\n');
  fs.writeFileSync(LEDGER, stale.endsWith('\n') ? stale : stale + '\n');
  assert.equal(fs.readFileSync(LEDGER, 'utf8').indexOf('| ' + victimNumber + ' |'), -1, 'the worktree starts without that row');

  const result = py(`
changed = m.merge_ledger_with_tip('.', '${NUMBER}', 'w4', 'Round ${NUMBER} (w4): a probe round')
body = open(m.LEDGER, encoding='utf-8').read()
rows = [l for l in body.splitlines() if l.startswith('| ')]
nums = [l.split('|')[1].strip() for l in rows]
print(json.dumps({'changed': changed, 'rows': len(rows),
  'victim': [l for l in rows if l.startswith('| ${victimNumber} ')],
  'mine': [l for l in rows if l.startswith('| ${NUMBER} ')],
  'dupes': sorted({n for n in nums if nums.count(n) > 1})}))
`);

  assert.equal(result.changed, true, 'the union wrote the file: ' + JSON.stringify(result));
  assert.equal(result.victim.length, 1, 'the row the tip had is back, once: ' + JSON.stringify(result.victim));
  assert.equal(result.mine.length, 1, 'and the round\'s own row is in with the number it claimed: ' + JSON.stringify(result.mine));
  assert.deepEqual(result.dupes, [], 'and no number appears twice: ' + JSON.stringify(result.dupes));
  assert.ok(result.rows >= tipRows.length, 'the ledger did not lose rows: ' + result.rows + ' against ' + tipRows.length);

  const again = py(`
changed = m.merge_ledger_with_tip('.', '${NUMBER}', 'w4', 'Round ${NUMBER} (w4): a probe round')
print(json.dumps({'changed': changed}))
`);
  assert.equal(again.changed, false, 'a second union is a no-op: ' + JSON.stringify(again));

  console.log('PASS the ledger is written from the tip, row ' + victimNumber + ' comes back, the round\'s row goes in once, and the union is idempotent');
} finally {
  fs.writeFileSync(LEDGER, original);
}
