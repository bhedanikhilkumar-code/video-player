// GUARD-BUDGET: 60 s
// Round 16035 (w13), from main's identity audit: a row in rounds/needs-tag.md said a tag was owed without saying whose lane or round owed it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('| tag | version | merge | why | day | lane | round |'),
  'the table must have a column for the lane and one for the round');
assert.ok(src.includes('def needs_tag_row(root, tag, version, merge, why, day, lane=None, number=None):'),
  'the row is written by a function that takes the lane and the round');
assert.ok(src.includes("globals()['_LANDING_LANE'] = _lane") && src.includes("globals()['_LANDING_NUMBER'] = _number"),
  'and the landing keeps the two where that function can read them');
assert.ok(src.includes("needs_tag_row(os.environ.get('VP_REPO_DIR') or os.getcwd()"),
  'the writer asks the rule for the row rather than formatting it inline');
assert.ok(src.includes("_rule_fixture(root, 'needs-tag-row.py')"), 'the rule is a committed fixture the guard can drive');

const probe = `
import importlib.util, os, sys
sys.path.insert(0, 'scripts')
import land
spec = importlib.util.spec_from_file_location('ntr', os.path.join('tests', 'fixtures', 'needs-tag-row.py'))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

row = m.format_row('v196.7', '196.7.0', 'de7c777b', 'the tag could not be published', '2026-12-29', 'w13/round-16035', 16035)
got = m.parse_row(row)
assert got['lane'] == 'w13/round-16035' and got['round'] == '16035', 'a new row says whose work is missing: ' + repr(got)
assert got['tag'] == 'v196.7' and got['merge'] == 'de7c777b', 'and still says what is missing'

old = '| v190.1 | 190.1.0 | abcd1234 | the unsigned tag did not read back | 2026-12-28 |'
got_old = m.parse_row(old)
assert got_old['tag'] == 'v190.1' and got_old['why'] == 'the unsigned tag did not read back', 'an older five-column row still reads'
assert got_old['lane'] == '' and got_old['round'] == '', 'with no lane and no round, which is what it never had'
assert row.count('|') == 8, 'seven cells plus the closing pipe: ' + row
assert land.needs_tag_row('.', 'v196.7', '196.7.0', 'de7c777b', 'why', '2026-12-29', 'w13/x', 16035).count('|') == 8, 'land.py asks the rule'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 40000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a needs-tag row says whose round it is');
