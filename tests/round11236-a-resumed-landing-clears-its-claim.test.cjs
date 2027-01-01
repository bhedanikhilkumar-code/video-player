// Round 11236 (worker 4, from my own landing of 11226). That round made the landing clear its own claim after the merge -
// and then 11226's own claim was still on the remote after it merged, because the merge happened through --resume, which
// merges by a different route and never reached the cleanup. A fix that covers one path and not the other is the shape
// this desk has been catching all night, so the resume path clears the claim now and this drives it.
//
// Driven against a stand-in API with drop_branch and watch_pages stubbed out, because the question is whether the claim is
// deleted on this path - not what GitHub answers about a branch or a Pages build.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { execFileSync } = require('node:child_process');

// Round 11236 was written before the tag rule existed, and the resumed path now stops when the merge it is finishing carries
// no package.json version to release - the stub's merge sha does not exist in the repo, so that read fails and the call stops
// with exit 7 after the claim is already gone. The harness threw on any non-zero exit, so a guard about claims went red for a
// reason that has nothing to do with claims. It now lets the call stop, records why, and the assertions below keep the
// original subject: the claim is cleared, and the only stop allowed is the version rule - never a cleanup failure.
const allowedStop = (r) => r.code === 0 || /carries no package\.json version/.test(r.said);

const root = path.join(__dirname, '..');

const py = (body) => {
  const script = `
import sys, json, io, contextlib, importlib.util, urllib.error
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
${body}
`;
  const file = path.join(os.tmpdir(), 'resume-' + process.pid + '-' + script.length + '.py');
  fs.writeFileSync(file, script);
  try {
    const out = execFileSync('python3', [file], { cwd: root, encoding: 'utf8',
      env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) }).trim().split('\n');
    return JSON.parse(out.filter((l) => l.trim().startsWith('{')).pop());
  } catch (e) {
    throw new Error('python failed: ' + ((e.stderr || '') + (e.stdout || '') + e.message).slice(0, 500));
  }
};

// A pull request that is already merged, and a claim ref that the delete does or does not remove.
const STUB = `
def build(merged=True, survives=False):
    deleted = []
    def fake_api(method, p, body=None, tok=None, quiet=False):
        if method == 'DELETE' and '/git/refs/claims/' in p:
            deleted.append(p.rsplit('/', 1)[-1])
            return {}
        if method == 'GET' and '/git/refs/claims/' in p:
            # Round 13116 (w4): claim_holder reads ONE ref (a 404 is the claim being gone, a 200 is it surviving), and this
            # stub only answered the matching-refs listing it used to read - so a surviving claim came back as gone and the
            # guard went red on a sentence land.py still prints. Both reads are answered now.
            if survives:
                return {'object': {'sha': 'aa11236'}}
            raise urllib.error.HTTPError(p, 404, 'Not Found', {}, io.BytesIO(b''))
        if method == 'GET' and '/matching-refs/' in p:
            if survives:
                return [{'ref': 'refs/claims/11236', 'object': {'sha': 'aa11236'}}]
            return []
        if method == 'GET' and '/git/commits/' in p and '/commits/' in p and not p.endswith('/commits/abc1234'):
            return {'message': 'number 11236 claimed 2026-12-17T13:00:00Z by w4 - a round',
                    'committer': {'date': '2026-12-17T13:00:00Z'}}
        if method == 'GET' and p.endswith('/commits/abc1234'):
            return {'parents': [{'sha': 'deadbeef'}]}
        if method == 'GET' and '/pulls/' in p:
            return {'number': 4323, 'title': 'Round 11236 (w4): the claim goes with a resumed landing',
                    'merged': merged, 'merged_at': '2026-12-17T13:00:00Z' if merged else None,
                    'merge_commit_sha': 'abc1234' if merged else None,
                    'mergeable': True, 'mergeable_state': 'clean',
                    'head': {'sha': 'deadbeef', 'ref': 'w4/11236-resume-claim'}}
        if method == 'PUT' and '/merge' in p:
            return {'sha': 'abc1234'}
        if method == 'GET' and '/check-runs' in p:
            return {'check_runs': []}
        raise urllib.error.HTTPError(p, 404, 'Not Found', {}, io.BytesIO(b''))
    return fake_api, deleted
`;

const alreadyMerged = py(STUB + `
m.api, deleted = build(merged=True)
m.token = lambda: 'tok'
m.drop_branch = lambda *a, **k: None
m.watch_pages = lambda *a, **k: None
buf = io.StringIO()
code = 0
with contextlib.redirect_stdout(buf):
    try:
        m.resume(4323)
    except SystemExit as e:
        code = e.code if isinstance(e.code, int) else 1
print(json.dumps({'deleted': deleted, 'said': buf.getvalue(), 'code': code}))
`);
assert.deepEqual(alreadyMerged.deleted, ['11236'],
  'a resumed landing that was already merged clears its claim: ' + JSON.stringify(alreadyMerged));
assert.match(alreadyMerged.said, /released the claim on 11236/,
  'and says it read the refs back: ' + alreadyMerged.said);
assert.ok(allowedStop(alreadyMerged),
  'and if the call stops after that, it stops on the version rule and not on a claim: ' + alreadyMerged.said);
assert.doesNotMatch(alreadyMerged.said, /FAILED CLEANUP/,
  'a claim that was deleted is never reported as a failed cleanup: ' + alreadyMerged.said);

const survives = py(STUB + `
m.api, deleted = build(merged=True, survives=True)
m.token = lambda: 'tok'
m.drop_branch = lambda *a, **k: None
m.watch_pages = lambda *a, **k: None
buf = io.StringIO()
code = 0
with contextlib.redirect_stdout(buf):
    try:
        m.resume(4323)
    except SystemExit as e:
        code = e.code if isinstance(e.code, int) else 1
print(json.dumps({'deleted': deleted, 'said': buf.getvalue(), 'code': code}))
`);
assert.match(survives.said, /FAILED CLEANUP/,
  'a claim that survives a resumed landing is reported as a failed cleanup: ' + survives.said);
assert.ok(allowedStop(survives),
  'and that report is printed before the version rule stops the call: ' + survives.said);

const justMerged = py(STUB + `
m.api, deleted = build(merged=False)
m.token = lambda: 'tok'
m.drop_branch = lambda *a, **k: None
m.watch_pages = lambda *a, **k: None
buf = io.StringIO()
code = 0
with contextlib.redirect_stdout(buf):
    try:
        m.resume(4323)
    except SystemExit as e:
        code = e.code if isinstance(e.code, int) else 1
print(json.dumps({'deleted': deleted, 'said': buf.getvalue(), 'code': code}))
`);
assert.deepEqual(justMerged.deleted, ['11236'],
  'and a resume that does the merge itself clears it too: ' + JSON.stringify(justMerged));
assert.ok(allowedStop(justMerged),
  'and the merge route stops on the same version rule, not on a claim: ' + justMerged.said);

console.log('round11236: a resumed landing clears its claim, on both of the routes a resume can take');
