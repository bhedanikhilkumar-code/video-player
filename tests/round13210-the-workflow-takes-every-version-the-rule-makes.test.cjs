// Round 13210 (w12): the release workflow validates the tag it is dispatched with, and its check is the only thing standing
// between a typo and a publish. The rule that makes versions rolls the minor over after 9 (v44.9 -> v45.0), so the check has
// to accept every tag that rule can produce and refuse the shapes it cannot - a check narrower than the rule refuses a real
// release, and a check wider than it lets a version nobody derived through. Both halves are asserted against the workflow's
// own pattern, read from the file rather than copied here, so a narrower edit fails this guard.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const workflow = fs.readFileSync(path.join(root, '.github', 'workflows', 'package-release.yml'), 'utf8');

// the pattern itself carries a character class with a ] in it, so the capture runs to the closing ]] of the test
const m = /VP_TAG"?\s*=~\s*(\^.+?)\s*\]\]/.exec(workflow);
assert.ok(m, 'the workflow validates the tag with a pattern this guard can read');
const pattern = new RegExp(m[1]);
assert.ok(pattern.test('v44.5'), 'the pattern accepts an ordinary tag (' + m[1] + ')');

// every tag the roll-over rule can produce, from the rule itself rather than from a list kept by hand
const script = `
import importlib.util, json
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
out, v = [], "v1.0"
for _ in range(1200):
    out.append(v)
    v = m.bump_version(v)
print(json.dumps(out))
`;
const file = path.join(os.tmpdir(), 'tags-' + process.pid + '.py');
fs.writeFileSync(file, script);
const made = JSON.parse(execFileSync('python3', [file], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());
assert.ok(made.length > 100, 'the rule produced a run of versions to test (' + made.length + ')');
const refused = made.filter((t) => !pattern.test(t));
assert.deepEqual(refused, [], 'the workflow accepts every tag the rule can make (refused: ' + JSON.stringify(refused.slice(0, 5)) + ')');
assert.ok(made.includes('v44.9') && made.includes('v45.0'), 'including the roll-over pair (' + made.slice(40, 46) + ')');

// and the shapes the rule cannot make are refused, so the check is not simply permissive
for (const bad of ['v44.10', 'v44', 'v44.5.1', 'V44.5', 'v44.5x', '44.5', 'v-1.0']) {
  assert.equal(pattern.test(bad), false, 'the workflow refuses ' + bad + ' (' + m[1] + ')');
}

console.log('PASS the release workflow accepts every version the roll-over rule makes, and refuses the rest');
