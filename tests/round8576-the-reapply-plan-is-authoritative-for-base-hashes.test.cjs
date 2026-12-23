// Round 8576 (worker 4, from main through w2's five refusals). --reapply carries a round onto a base that moved; the module's
// BASEFILE hash stops a stale file landing unnoticed. Two mechanisms guarding the same thing could refuse a round forever: w2's fifth
// refusal demanded a BASEFILE_0 for index.html computed from the base it had reset to, and had the base moved again before the lock,
// that hash would have been stale for the base the lock holds and the same refusal would have fired again.
//
// The plan is the stronger evidence - the script has just written those files on the tree the lock holds - so with --reapply the plan
// is authoritative for the base hashes. This drives preflight both ways on the real tree: trusted, it passes and says so; untrusted, it
// still stops with the refusal w2 saw.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const driver = `
import sys, json, io, contextlib, os
sys.path.insert(0, "scripts")
import land
FILES = json.loads(os.environ["R8576_FILES"])
UNDECLARED = ["index.html"] + (["scripts/bundles.manifest"] if "scripts/bundles.manifest" in FILES else [])
out = {}
buf = io.StringIO()
try:
    with contextlib.redirect_stdout(buf):
        land.preflight(".", "HEAD", [], FILES, None, trust_plan=True)
    out["trusted"] = "passed"
except SystemExit as e:
    out["trusted"] = "stopped %s" % e.code
out["said"] = buf.getvalue()
# Round 13397 (w17): no module at all now has its own refusal ("no patch module was given to this landing"), which
# fires before the per-file check - round 12708 added it because a missing module and a stale module looked the same
# from the file that got named. This case is about the per-file check, so it hands in a module that declares a real
# base hash for a file the landing does not touch, and index.html is the one left undeclared.
import hashlib, subprocess, tempfile, os as _os
blob = subprocess.run(["git", "show", "HEAD:package.json"], capture_output=True, check=True).stdout
mod = tempfile.mkstemp(suffix=".py")[1]
open(mod, "w").write(('BASEFILE_0 = "package.json %s"' % hashlib.sha256(blob).hexdigest()) + chr(10))
buf2 = io.StringIO()
try:
    with contextlib.redirect_stdout(buf2):
        # Round 13451 (w15): the undeclared files are fixed, not the tree's list. Preflight demands a declaration for
        # every file a landing names, so with the tree's list a tree whose only change is package.json - which this
        # module does declare - was accepted and this half went red, which is how it failed in a sweep on a dirty worktree.
        # The list is fixed at index.html plus the manifest when the tree has one changed, so this call reaches the
        # declaration check in every tree state instead of being stopped by the manifest check on a relinking tree.
        land.preflight(".", "HEAD", [mod], UNDECLARED, None)
    out["untrusted"] = "passed"
except SystemExit as e:
    out["untrusted"] = "stopped %s" % e.code
_os.unlink(mod)
out["refusal"] = buf2.getvalue()
print(json.dumps(out))
`;
// Round 13436 (w15): this drove preflight with a file list of exactly one path, so a landing that relinks - whose prepared
// tree carries a scripts/bundles.manifest that differs from HEAD and which that landing does commit - was refused for a
// manifest "this round does not commit" that it did commit. The list is the landing's real one now: the files this tree
// changes against HEAD, which is what a prepared tree is. A clean tree keeps the one-path call, so the guard still runs on
// main where nothing has been prepared.
const changed = execFileSync('git', ['status', '--porcelain', '--untracked-files=all'], { cwd: root, encoding: 'utf8' })
  .split('\n').map((l) => l.slice(3).trim()).filter(Boolean).sort();
const files = changed.length ? changed : ['index.html'];
const run = (list) => JSON.parse(execFileSync('python3', ['-c', driver], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { R8576_FILES: JSON.stringify(list) }) }).trim().split('\n').pop());
const out = run(files);

assert.equal(out.trusted, 'passed', 'a plan from --reapply is authoritative: the landing is not refused: ' + JSON.stringify(out.trusted) + ' for files ' + JSON.stringify(files));
assert.match(out.said, new RegExp('the --reapply plan is authoritative for the base hashes of ' + files.length + ' file\\(s\\)'),
  'and the landing says which rule it followed, for the whole landing file list: ' + JSON.stringify(out.said));

// Round 13436 (w15): the pair that makes this a fix rather than a loosening. When the tree changes the manifest and the
// landing does NOT commit it, the same call must still be refused, with the sentence that names it.
if (changed.indexOf('scripts/bundles.manifest') >= 0) {
  const without = run(files.filter((f) => f !== 'scripts/bundles.manifest'));
  assert.equal(without.trusted, 'stopped 4',
    'a prepared tree that changes the manifest and does not commit it is still refused: ' + JSON.stringify(without.trusted));
  assert.match(without.said, /scripts\/bundles\.manifest does not match HEAD and this round does not commit it/,
    'with the sentence that names the manifest: ' + JSON.stringify(without.said));
}
assert.match(out.said, /regenerated on the tree the plan produced/, 'naming why: ' + JSON.stringify(out.said));

assert.equal(out.untrusted, 'stopped 4', 'without a plan the declaration is still demanded: ' + JSON.stringify(out.untrusted));
assert.match(out.refusal, /does not declare the base hash of /,
  'with the refusal w2 met: ' + JSON.stringify(out.refusal));

// Shape assertion, labelled: the --reapply call site is the one that trusts the plan.
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
// Round 8914: these pinned the exact text of two call sites, so round 8687 adding `committing=not args.gate_only` to one
// of them turned both red on main. Read the call sites instead of pinning them: exactly one trusts the plan, and the
// re-prep path asks for the declaration check with the landing file list and does not trust it.
const calls = src.split('\n').filter((l) => l.includes('preflight(') && !l.includes('def preflight'));
const trusting = calls.filter((l) => /trust_plan=True/.test(l));
assert.equal(trusting.length, 1, 'exactly one call site trusts the plan: ' + JSON.stringify(calls));
assert.match(trusting[0], /landing_files\(args\.files, args\.delete\)/,
  'and it is the re-apply path, asking for the landing file list: ' + trusting[0].trim());
const prep = calls.filter((l) => /landing_files\(args\.files, args\.delete\)/.test(l) && !/trust_plan=True/.test(l));
assert.ok(prep.length >= 1,
  'and the re-prep path does not, because its module is regenerated by the prep it just ran: ' + JSON.stringify(calls));

console.log('round8576: with --reapply the plan is authoritative for the base hashes, and without it the declaration is still demanded');
