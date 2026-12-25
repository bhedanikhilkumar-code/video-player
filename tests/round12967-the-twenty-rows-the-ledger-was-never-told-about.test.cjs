// GUARD-BUDGET: 15 s - it reads twenty commits and compares the rows written from them.
//
// Round 12967 (w4): the twenty rows the ledger was never told about.
//
// Twenty rounds landed on 2026-12-17 with subjects that write the number without the word, so the old auditor never saw
// them and no row was ever written. This holds the rows that repair them: one row each, no number touched twice, and every
// lane, date and title taken from the commit named as the cause rather than from a claim about the subject.
//
// It has to fail on the tree before the rows are written, where the twenty are missing.
//
// The ACCEPT case is the one that keeps a repair from becoming a rewrite: a round that already had a row is left exactly as
// it was, and no number ends up with two.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

const PY = String.raw`
import datetime, io, json, os, re, subprocess, sys

root = sys.argv[1]
IST = datetime.timezone(datetime.timedelta(hours=5, minutes=30))
CAUSES = [
    ('9299', '76a6fa52'), ('9466', 'e6712e38'), ('9467', 'd19a020a'), ('9468', 'de46634e'),
    ('9469', 'd3a6671a'), ('9470', '74dd8190'), ('9471', 'edf9d999'), ('9472', '1be45419'),
    ('9473', 'd386c82a'), ('9474', '8599a9e7'), ('9481', '7780de0a'), ('9482', '9a8c04a0'),
    ('9484', '0344f4dd'), ('10030', 'ba087f5f'), ('10031', 'df6a5204'), ('10032', 'b12e102a'),
    ('10033', '935c608f'), ('10034', '0bafd606'), ('10035', 'f71d86e0'), ('10036', '52d8f033'),
]
body = io.open(os.path.join(root, 'rounds', 'NUMBERS.md'), encoding='utf-8').read()
rows = [l for l in body.splitlines() if l.startswith('|') and l.count('|') >= 4 and l.split('|')[1].strip().isdigit()]
out = {'counts': {}, 'wrong': [], 'dupes': [], 'kept': {}}
for number, sha in CAUSES:
    mine = [l for l in rows if l.split('|')[1].strip() == number]
    out['counts'][number] = len(mine)
    if len(mine) > 1:
        out['dupes'].append(number)
    if not mine:
        continue
    got = subprocess.run(['git', 'log', '-1', '--format=%ct %s', sha], cwd=root, capture_output=True, text=True)
    stamp, _, subject = (got.stdout or '').strip().partition(' ')
    want_day = datetime.datetime.fromtimestamp(int(stamp), IST).strftime('%Y-%m-%d')
    fields = [f.strip() for f in mine[0].split('|')]
    lane, day, title = fields[2], fields[3], fields[4]
    if day != want_day:
        out['wrong'].append('%s date %s != %s' % (number, day, want_day))
    if title != subject.replace('|', '/').strip():
        out['wrong'].append('%s title %r != %r' % (number, title[:40], subject[:40]))
    m = re.search(r'\(([^)]+)\)', subject)
    want_lane = (m.group(1).strip() if m else '?')
    if lane != want_lane:
        out['wrong'].append('%s lane %s != %s' % (number, lane, want_lane))
# a round that already had a row before this repair must be untouched: 10037 landed on 12-19 with a row of its own
kept = [l for l in rows if l.split('|')[1].strip() == '10037']
out['kept']['10037'] = kept[0].strip() if kept else ''
print(json.dumps(out))
`;

const run = spawnSync('python3', ['-c', PY, ROOT], { encoding: 'utf8', timeout: 12000 });
assert.equal(run.status, 0, 'the rows were read against their commits: ' + (run.stderr || '').slice(-600));
const out = JSON.parse(run.stdout.trim().split('\n').pop());

const numbers = Object.keys(out.counts);
assert.equal(numbers.length, 20, 'twenty rounds are checked: ' + numbers.length);
for (const n of numbers) {
  assert.equal(out.counts[n], 1, 'round ' + n + ' has exactly one row: ' + out.counts[n]);
}
assert.deepEqual(out.dupes, [], 'no number ends up with two rows: ' + JSON.stringify(out.dupes));
assert.deepEqual(out.wrong, [], 'every row takes its lane, date and title from the commit named as its cause: '
  + JSON.stringify(out.wrong));

// ACCEPT: a round that already had a row is left as it was
assert.match(out.kept['10037'], /^\| 10037 \| worker 8 \| 2026-12-19 \|/,
  'the round that already had a row keeps it unchanged: ' + JSON.stringify(out.kept['10037']));

console.log('round 12967: twenty rounds the auditor could not see have one row each, written from the commit that landed them');
