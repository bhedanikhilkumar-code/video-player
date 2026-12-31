// GUARD-BUDGET: 60 s
// Round 16273 (w13), from main and w12's three refusals: "the patch was written against a different rounds/NUMBERS.md".
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def ledger_only_grew(root, base, text=None):'), 'the ledger has its own question');
assert.ok(src.includes('if path == LEDGER:'), 'asked in the loop that compares base hashes');
assert.ok(src.includes('lost %d row(s) the base carries'), 'a ledger that lost a row is refused');
assert.ok(src.includes('carries %d number(s) twice'), 'and one that repeats a number');
assert.ok(src.includes("_rule_fixture(os.getcwd(), 'the-ledger-only-grows.py')"), 'the rule is a committed fixture');

const probe = `
import os, subprocess, sys, tempfile
sys.path.insert(0, 'scripts')
import land

land.LEDGER = 'rounds/NUMBERS.md'
land.the_ledger_only_grows_rule = lambda: True

d = tempfile.mkdtemp()
os.makedirs(os.path.join(d, 'rounds'))
def git(*a):
    return subprocess.run(['git', '-C', d] + list(a), capture_output=True, text=True)
git('init', '-q', '-b', 'main'); git('config', 'user.email', 'g@e.com'); git('config', 'user.name', 'g')
base_rows = '| Number | Lane | Date | Round |\\n|---|---|---|---|\\n| 1 | w1 | d | r |\\n| 2 | w2 | d | r |\\n'
open(os.path.join(d, 'rounds', 'NUMBERS.md'), 'w').write(base_rows)
git('add', '-A'); git('commit', '-qm', 'base')
base = git('rev-parse', 'HEAD').stdout.strip()

# 1. the fleet moved the ledger and this round added its own row: it lands
moved = base_rows + '| 3 | w13 | d | r |\\n'
open(os.path.join(d, 'rounds', 'NUMBERS.md'), 'w').write(moved)
ok, why = land.ledger_only_grew(d, base)
assert ok is True, 'a ledger that only grew passes: ' + why

# 2. a row the base carried is gone: refused
ok, why = land.ledger_only_grew(d, base, text='| Number | Lane | Date | Round |\\n|---|---|---|---|\\n| 1 | w1 | d | r |\\n| 3 | w13 | d | r |\\n')
assert ok is False and 'lost' in why, 'a rewritten ledger is refused: ' + why

# 3. the same number twice: a real conflict, still refused
ok, why = land.ledger_only_grew(d, base, text=base_rows + '| 2 | w13 | d | r |\\n')
assert ok is False and 'twice' in why, 'a repeated row is refused: ' + why

# 4. nothing added: refused, because the commit would land without a row
ok, why = land.ledger_only_grew(d, base, text=base_rows)
assert ok is False and 'no row this landing added' in why, 'a ledger with no new row is refused: ' + why

# 5. the ledger is not in the hash loop any more
assert 'if path == LEDGER:' in open(os.path.join(os.getcwd(), 'scripts', 'land.py')).read()
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - the ledger is checked by its rows, not its hash');
