// Round 14590 (lane w13), rewritten by 14608: the check refuses nothing. One path reaches the file list from several
// sources - the prep's printed line, --files, the bundle pointer step - and refusing the second one stopped every landing
// whose base moved during the gate. The list is folded instead, and the landing says what it folded.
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
print(json.dumps(${call}))
`;
  const file = path.join(os.tmpdir(), 'fold-' + process.pid + '-' + Math.random().toString(16).slice(2) + '.py');
  fs.writeFileSync(file, script);
  const out = execFileSync('python3', [file], { cwd: root, encoding: 'utf8' });
  return JSON.parse(out.trim().split('\n').pop());
}

// a path named twice in --files comes back once, and nothing is refused
{
  const out = drive("m.fold_duplicate_paths(['index.html', 'app-1.aaaa.js', 'index.html'], [])");
  assert.deepEqual(out[0], ['index.html', 'app-1.aaaa.js'], 'the list names each path once (' + JSON.stringify(out) + ')');
  assert.deepEqual(out[1], [], 'nothing was deleted (' + JSON.stringify(out) + ')');
}

// a path written and deleted at once stays written
{
  const out = drive("m.fold_duplicate_paths(['index.html'], ['index.html'])");
  assert.deepEqual(out[0], ['index.html'], 'it stays written (' + JSON.stringify(out) + ')');
  assert.deepEqual(out[1], [], 'and is not deleted (' + JSON.stringify(out) + ')');
}

// a clean pair is unchanged
{
  const out = drive("m.fold_duplicate_paths(['index.html', 'app-1.aaaa.js'], ['app-1.bbbb.js'])");
  assert.deepEqual(out, [['index.html', 'app-1.aaaa.js'], ['app-1.bbbb.js']], 'a clean pair is unchanged (' + JSON.stringify(out) + ')');
}

// and the commit answer with no errors field still prints GitHub's own sentence
{
  const out = drive("m.commit_refusal_detail({'message': 'Tree SHA does not match', 'status': '422'})");
  assert.ok(String(out).includes('Tree SHA does not match'), 'the answer is printed (' + JSON.stringify(out) + ')');
}

console.log('PASS the file list is folded, not refused, and a commit refusal prints GitHub s own answer');
