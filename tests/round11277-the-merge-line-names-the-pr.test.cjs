// Round 11277 (worker 4). Two rounds tonight were killed at the sandbox wall AFTER their merge returned, and the line they
// left behind named the base, the commit and the merge but not the pull request - so the next call had no --resume
// argument, the merged branch stayed on the remote and the Pages read never happened. The line names the PR now, and
// carries the command that finishes the landing, so the gap closes from the line itself.
//
// The second half is the resume path that does that finishing: it deletes the branch and reads the Pages check on the
// merged head. It asked GitHub about an empty sha when a pull request read merged with no merge commit recorded, which
// answered "could not read the Pages check" and left the read undone. It reads the head in that case now.
//
// Both halves are driven, not read: merge_line() is called and its text is inspected, and resume() runs against a
// stand-in API with drop_branch and watch_pages captured, so what is asserted is what the tool does.
//
// Round 13469 (w4), from the nightly's fourth chunk: this guard went red at 0.2 s on every run, because its stand-in
// modelled the api() the resume path called when the guard was written and the path has grown twice since - clear_own_claim
// passes quiet= (13248), and resume reads package.json in the merge to decide whether it introduces a version. The stand-in
// threw TypeError on the first, so the merge line it exists to protect was not being measured at all; with the signature
// fixed it got further and aborted on a version it could not read. A stand-in has to model what the path asks for, or the
// guard tests the stand-in. It takes **kw, answers the version read, records the calls it is given, and the guard asserts the
// DELETE the resume makes on the round's claim - by what it did, not by the arguments it passed.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');

const py = (body) => {
  const script = `
import sys, json, io, base64, contextlib, importlib.util, urllib.error
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
${body}
`;
  const file = path.join(os.tmpdir(), 'mergeline-' + process.pid + '-' + script.length + '.py');
  fs.writeFileSync(file, script);
  try {
    const out = execFileSync('python3', [file], { cwd: root, encoding: 'utf8',
      env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) }).trim().split('\n');
    return JSON.parse(out.filter((l) => l.trim().startsWith('{')).pop());
  } catch (e) {
    throw new Error('python failed: ' + ((e.stderr || '') + (e.stdout || '') + e.message).slice(0, 600));
  }
};

// 1. the line a killed call leaves behind names the pull request and how to finish the landing
const line = py(`
print(json.dumps({'line': m.merge_line('8cc5736c', '993a2522', '7d43313f', 4380, None)}))
`);
assert.match(line.line, /PR #4380/, 'the line names the pull request: ' + line.line);
assert.match(line.line, /base=8cc5736c/, 'and the base it was built on: ' + line.line);
assert.match(line.line, /commit=993a2522/, 'and the commit: ' + line.line);
assert.match(line.line, /merge=7d43313f/, 'and the merge: ' + line.line);
assert.match(line.line, /git merge-base --is-ancestor 993a2522 origin\/main/,
  'and the command that proves the merge: ' + line.line);
assert.match(line.line, /--resume 4380/, 'and the command that finishes what a kill left: ' + line.line);

// a stacked landing names every commit it pushed, which is what the proof has to check
const stack = py(`
print(json.dumps({'line': m.merge_line('8cc5736c', 'aaaa1111', 'bbbb2222', 4381, ['aaaa1111', 'cccc3333'])}))
`);
assert.match(stack.line, /git cat-file -t aaaa1111 && git merge-base --is-ancestor aaaa1111 origin\/main && git cat-file -t cccc3333/,
  'a stack is proved commit by commit: ' + stack.line);

// 2. a resume of an already-merged pull request deletes the branch and reads Pages, with or without a merge commit
const STUB = `
def build(merge_sha):
    calls = []
    def fake_api(method, p, body=None, tok=None, **kw):
        calls.append((method, p))
        if method == 'GET' and 'contents/package.json' in p:
            return {'content': base64.b64encode(json.dumps({'version': '54.0.0'}).encode()).decode()}
        if method == 'GET' and '/pulls/' in p:
            return {'number': 4380, 'title': 'Round 11277 (w4): the merge line names the pull request',
                    'merged': True, 'merged_at': '2026-12-17T17:09:45Z', 'merge_commit_sha': merge_sha,
                    'head': {'sha': 'deadbeef', 'ref': 'w4/round-4380'}}
        if method == 'GET' and '/matching-refs/' in p:
            return []
        raise urllib.error.HTTPError(p, 404, 'Not Found', {}, io.BytesIO(b''))
    return fake_api, calls
`;

const withMerge = py(STUB + `
m.api, calls = build('abc1234')
m.token = lambda: 'tok'
m.drop_branch = lambda tok, branch, root: dropped.append(branch)
m.watch_pages = lambda sha, tok, limit=150: watched.append(sha)
dropped, watched = [], []
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    m.resume(4380)
print(json.dumps({'dropped': dropped, 'watched': watched, 'calls': calls}))
`);
assert.deepEqual(withMerge.dropped, ['w4/round-4380'], 'the merged branch is deleted: ' + JSON.stringify(withMerge));
assert.deepEqual(withMerge.watched, ['abc1234'], 'and the Pages check is read on the merge: ' + JSON.stringify(withMerge));
// The number the resume clears is the one in the pull request's title, not the pull request's own id: 11277 here.
const deletedClaim = (withMerge.calls || []).some((c) => c[0] === 'DELETE' && /\/git\/refs\/claims\/11277$/.test(c[1]));
assert.ok(deletedClaim, 'and it deletes the claim on the round it resumed: ' + JSON.stringify(withMerge.calls));

const noMergeSha = py(STUB + `
m.api, _ = build(None)
m.token = lambda: 'tok'
m.drop_branch = lambda tok, branch, root: dropped.append(branch)
m.watch_pages = lambda sha, tok, limit=150: watched.append(sha)
dropped, watched = [], []
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    m.resume(4380)
print(json.dumps({'dropped': dropped, 'watched': watched}))
`);
assert.deepEqual(noMergeSha.dropped, ['w4/round-4380'],
  'a pull request with no merge commit still gets its branch deleted: ' + JSON.stringify(noMergeSha));
assert.deepEqual(noMergeSha.watched, ['deadbeef'],
  'and the Pages check is read on the merged head rather than on an empty sha: ' + JSON.stringify(noMergeSha));

console.log('PASS the merge line names the PR and the resume command, and a resume cleans up with or without a merge commit');
