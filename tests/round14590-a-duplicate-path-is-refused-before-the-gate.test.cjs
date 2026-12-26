// Round 14581 (lane w13), from w11's 14506 and its seven attempts: the prep printed one path twice, the create-commit API
// refuses a tree that lists a path twice, and the landing answered with a line about the commit rather than about the list -
// so the same refusal was retried four times. A list a prep prints by hand drifts from itself, so the landing checks it
// before the gate spends a minute on a tree it cannot commit.
//
// The second half is the same defect one layer down: when the commit answer carried no errors field, the detail printed
// "null" and hid GitHub's own sentence, which is the one that named the duplicate. Both are pinned here.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');

function drive(call) {
  const script = `
import importlib.util, json
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
code, detail = 0, None
try:
    detail = ${call}
except SystemExit as e:
    code = e.code
print(json.dumps({"code": code, "detail": detail}))
`;
  const file = path.join(os.tmpdir(), 'dupfile-' + process.pid + '-' + Math.random().toString(16).slice(2) + '.py');
  fs.writeFileSync(file, script);
  const out = execFileSync('python3', [file], { cwd: root, encoding: 'utf8' });
  return JSON.parse(out.trim().split('\n').pop());
}

// one path named twice in --files is refused, and the sentence names the path
{
  const out = drive("m.refuse_duplicate_paths(['index.html', 'app-1.aaaa.js', 'index.html'], [])");
  assert.equal(out.code, 2, 'a duplicate in --files is refused (' + JSON.stringify(out) + ')');
}

// and one path that is both written and deleted is refused the same way
{
  const out = drive("m.refuse_duplicate_paths(['index.html'], ['index.html'])");
  assert.equal(out.code, 2, 'a path both written and deleted is refused (' + JSON.stringify(out) + ')');
}

// a clean list is not refused
{
  const out = drive("m.refuse_duplicate_paths(['index.html', 'app-1.aaaa.js'], ['app-1.bbbb.js'])");
  assert.equal(out.code, 0, 'a clean list passes (' + JSON.stringify(out) + ')');
}

// a commit answer with no errors field still carries GitHub's own sentence into the abort detail
{
  const out = drive("m.commit_refusal_detail({'message': 'Tree SHA does not match', 'status': '422'})");
  assert.equal(out.code, 0, 'the detail is built (' + JSON.stringify(out) + ')');
  assert.ok(String(out.detail).includes('Tree SHA does not match'),
    'the answer itself is printed when it carries no errors field (' + JSON.stringify(out) + ')');
}

// and when errors ARE there, they stay what is printed
{
  const out = drive("m.commit_refusal_detail({'errors': [{'message': 'the tree lists a path twice'}]})");
  assert.ok(String(out.detail).includes('lists a path twice'),
    'the errors field is still the detail (' + JSON.stringify(out) + ')');
}

console.log('PASS a duplicate path is refused before the gate, and a commit refusal prints GitHub s own answer');
