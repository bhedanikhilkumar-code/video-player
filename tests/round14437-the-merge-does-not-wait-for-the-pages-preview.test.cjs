// Round W13P2NUM (w13): the Cloudflare Pages preview starts on every push and takes about 80 s. The landing waited for it
// before asking for the merge - and in that window the fleet moved main, the pull request's base went stale, and the merge
// was refused with 405 after a wait that bought nothing. The deploy happens AFTER the merge; it cannot be a correctness gate
// on the merge itself.
//
// The decision is one function so this guard can drive every case of it: app code, tooling, a round with no app code, and
// the flag that asks for the old wait back.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(root, 'scripts', 'land.py');

function drive(body) {
  const script = `
import importlib.util, json
spec = importlib.util.spec_from_file_location("land", ${JSON.stringify(LAND)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
${body}
`;
  const file = path.join(os.tmpdir(), 'pageswait-' + process.pid + '-' + Math.random().toString(16).slice(2) + '.py');
  fs.writeFileSync(file, script);
  return JSON.parse(execFileSync('python3', [file], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());
}

const got = drive(`
print(json.dumps({
  "app": m.merge_check_wait(False, ["index.html"], False),
  "app_flag": m.merge_check_wait(False, ["index.html"], True),
  "tooling": m.merge_check_wait(True, ["index.html"], True),
  "docs": m.merge_check_wait(False, ["docs/lane-notes.md"], True),
  "budget": m.MERGE_CHECK_WAIT,
}))
`);

assert.equal(got.app, 0, 'an app round does not wait for the Pages preview (' + JSON.stringify(got) + ')');
assert.equal(got.app_flag, got.budget, '--pages-watch asks the old wait back (' + JSON.stringify(got) + ')');
assert.ok(got.budget > 0, 'and the wait it asks for is the one it had (' + JSON.stringify(got) + ')');
assert.equal(got.tooling, 0, 'a tooling round never waits (' + JSON.stringify(got) + ')');
assert.equal(got.docs, 0, 'a round with no app code never waits (' + JSON.stringify(got) + ')');

// and the landing actually asks: the flag reaches the decision, and the sentence says why
const source = fs.readFileSync(LAND, 'utf8');
assert.match(source, /wait_for_merge_check\(sha, tok, args\.tooling, args\.files, bool\(getattr\(args, 'pages_watch', False\)\)\)/,
  'the landing passes the flag to the wait');
assert.match(source, /does not wait for the deploy preview before the merge/,
  'and says so, rather than leaving the log silent about a check it did not wait for');
assert.match(source, /--pages-watch/, 'the flag is named in the parser');

console.log('ok: no landing waits for the Pages preview before the merge, and --pages-watch asks for the old wait back');
