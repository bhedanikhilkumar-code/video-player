// Round 8570 (worker 4, from main). The base-hash declaration used to be demanded for every file the worktree showed as dirty, so a
// tracked patch module left behind by an earlier round made the gate ask a lane about a file it does not write and will not commit.
// Worker 6 lost four attempts to that, and the sentence named a file nobody had changed.
//
// A file the commit does not carry cannot land a stale copy of itself, so the check belongs on the commit's own file list. This
// drives the function that produces that list, and asserts - as a labelled shape check - that preflight is given it rather than the
// wider set the guard sample uses.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'land8570-'));
const driver = `
import sys, json
sys.path.insert(0, "scripts")
import land
print(json.dumps({
  "files": land.landing_files(["index.html", "app-1.new.js"], ["app-1.old.js"]),
  "dupes": land.landing_files(["index.html", "index.html"], []),
  "none": land.landing_files([], []),
  "dirty_not_listed": land.landing_files(["index.html"], []),
}))
`;
fs.writeFileSync(path.join(tmp, 'driver.py'), driver);
const out = JSON.parse(execFileSync('python3', [path.join(tmp, 'driver.py')], { cwd: root, encoding: 'utf8' }).trim());

assert.deepEqual(out.files, ['app-1.new.js', 'app-1.old.js', 'index.html'],
  'the files a landing writes, and the bundle it deletes, are what it must declare: ' + JSON.stringify(out.files));
assert.deepEqual(out.dupes, ['index.html'], 'a file named twice is asked about once');
assert.deepEqual(out.none, [], 'a landing with no files asks for nothing');
assert.deepEqual(out.dirty_not_listed, ['index.html'],
  'a dirty file the landing does not carry is not in the list, which is the whole point: ' + JSON.stringify(out.dirty_not_listed));

// Shape assertion, and only that: preflight is given the landing's own files, while the guard sample keeps the wider set.
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
// Round 8914: this pinned the whole call, so round 8687 adding `committing=not args.gate_only` turned it red on main for a
// keyword that changes nothing about which files the declaration check is asked about. It now reads the gate's own call
// site - the one that passes committing= - rather than any call site, because a loose match passed a mutated tree in which
// that call had been handed args.files instead of the landing file list, on the strength of another call site matching.
// Round 13115 (w4): this pinned the call to ONE LINE, and land.py now wraps it - `preflight(...)` on the first line,
// `committing=...` on the second - so the filter found nothing and the guard went red on a call that had not changed what
// it does. The call is read as a statement now: from `preflight(` to its matching close paren, whatever the line breaks,
// because the property is which list the call is handed and not how the call is wrapped.
const preflightCalls = [];
for (let at = src.indexOf('preflight('); at >= 0; at = src.indexOf('preflight(', at + 1)) {
  if (src.slice(Math.max(0, at - 4), at) === 'def ') continue;
  let depth = 0, i = at + 'preflight'.length;
  for (; i < src.length; i++) {
    if (src[i] === '(') depth += 1;
    else if (src[i] === ')' && --depth === 0) break;
  }
  preflightCalls.push(src.slice(at, i + 1).replace(/\s+/g, ' '));
}
const gateCall = preflightCalls.filter((c) => c.includes('committing='));
assert.equal(gateCall.length, 1, 'the gate path makes exactly one preflight call: ' + JSON.stringify(preflightCalls.map((c) => c.slice(0, 70))));
assert.match(gateCall[0], /landing_files\(args\.files, args\.delete\)/,
  'the declaration check follows the commit file list: ' + gateCall[0].slice(0, 200));
assert.match(src, /touched = sorted\(set\(args\.files \+ args\.delete \+ \[c for c in changed/,
  'and the guard sample still follows every file the tree shows as changed');

console.log('round8570: a base hash is asked for the files a landing writes, not for every dirty file in the worktree');
