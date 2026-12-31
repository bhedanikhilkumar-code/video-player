"""Drive a fake landing through scripts/land.py's own pre-flight chain, and make the chain refuse.

The question this answers: can a guard prove a landing end to end, instead of asserting things about the file it reads?
The chain refuses in its own words, and each refusal is the desk being right - which is why a guard has to be able to show
one rather than only a success. A fake landing that can only succeed proves nothing.

Cases (all four must pass):
  clean       a fake round that gets past the chain and stops at the version check (the terminal refusal we control)
  stale       a report whose base is one commit behind: the chain's own stale-base refusal
  undeclared  a tree with a line REMOVED from a tracked file the round does not declare: the gate's changed-set refusal
  added       a tree with a line ADDED to a tracked file the round does not declare: the same refusal, and the case that
              walked through this gate untouched until round 13385

What it does: imports land.py's module, answers every API read and write locally (no push, no merge, nothing on GitHub -
the GraphQL call that creates the pull request is refused here so a case that got that far could not leave the machine),
and runs the chain on a throwaway worktree. Run it from the root of a checkout that is at origin/main:

    python3 scripts/fake-landing.py clean|stale|undeclared|added

Exit 0 when the case refuses in the sentence it names, 1 when it does not, and the harness prints SKIP (exit 0) when the
tip has moved under it - a lane's checkout is at origin/main or it is not driving anything.
"""
import contextlib
import hashlib
import importlib.util
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import urllib.error

NL = chr(10)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# The chain also budgets the guard sample, and a fake round that changes land.py draws two dozen guards. The harness is
# not landing anything, so it asks for no sample and a call budget that cannot be the reason it stops. These have to be
# set before land.py is imported: the desk reads them once, at import.
os.environ['VP_GUARD_SAMPLE'] = '0'
os.environ['VP_BROWSER_SAMPLE'] = '0'
os.environ['VP_CALL_BUDGET'] = '1200'


def load():
    spec = importlib.util.spec_from_file_location('land', os.path.join(ROOT, 'scripts', 'land.py'))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def make_worktree(root, head, bump=True):
    wt = tempfile.mkdtemp(prefix='fake-landing-')
    subprocess.run(['git', 'worktree', 'add', '--detach', wt, head], cwd=root, capture_output=True)
    shutil.copy(os.path.join(root, 'scripts', 'land.py'), os.path.join(wt, 'scripts', 'land.py'))
    if bump:
        pkg = os.path.join(wt, 'package.json')
        data = json.load(open(pkg))
        data['version'] = '99.0.0'
        open(pkg, 'w').write(json.dumps(data, indent=2) + NL)
    return wt


def drive(case):
    m = load()
    root = ROOT
    subprocess.run(['git', 'fetch', '-q', 'origin', 'main'], cwd=root, capture_output=True)
    head = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=root, capture_output=True, text=True).stdout.strip()
    live = subprocess.run(['git', 'rev-parse', 'origin/main'], cwd=root, capture_output=True, text=True).stdout.strip()
    if head != live:
        return {'skipped': True, 'head': head[:8], 'live': live[:8]}

    wt = make_worktree(root, head)
    files = ['package.json', 'scripts/land.py']
    if case in ('undeclared', 'added'):
        # A tracked file the module does not declare. The refusal these two cases are about is the gate's changed-set
        # one, so the change is in the tree the gate reads, and one case adds a line where the other removes one.
        victim = os.path.join(wt, 'README.md')
        lines = open(victim, encoding='utf8').read().splitlines(True)
        if case == 'added':
            open(victim, 'a', encoding='utf8').write('a line nothing declares' + NL)
        else:
            open(victim, 'w', encoding='utf8').write(''.join(lines[1:]))
    mod = os.path.join(tempfile.mkdtemp(), 'module.py')
    subprocess.run([sys.executable, os.path.join(wt, 'scripts', 'mkpatch.py'), mod, head] + files, cwd=wt, capture_output=True)
    # The chain also wants the ledger's base hash declared, because a stale copy of it could land unnoticed. A real lane
    # gets this from its prep; the fake round declares it the same way.
    ledger_sha = subprocess.run(['git', 'show', '%s:rounds/NUMBERS.md' % head], cwd=wt, capture_output=True).stdout
    with open(mod, 'a') as fh:
        fh.write('BASEFILE_9 = "rounds/NUMBERS.md %s"' % hashlib.sha256(ledger_sha).hexdigest() + NL)

    base = head
    if case == 'stale':
        base = subprocess.run(['git', 'rev-parse', 'HEAD~1'], cwd=root, capture_output=True, text=True).stdout.strip()

    msg = tempfile.mkstemp(suffix='.txt')[1]
    open(msg, 'w').write('Round 99010: a fake landing' + NL + NL + 'body' + NL)
    title = tempfile.mkstemp(suffix='.txt')[1]
    open(title, 'w').write('Round 99010: a fake landing' + NL)
    body = tempfile.mkstemp(suffix='.txt')[1]
    open(body, 'w').write('a fake landing, driven to see the chain refuse' + NL)
    report = tempfile.mkstemp(suffix='.json')[1]
    open(report, 'w').write(json.dumps({
        'base': base, 'branch': 'w19/fake-landing', 'tree_hash': m.tree_hash(wt), 'gate': 'PASS',
        'files': files, 'delete': [], 'patch': [mod], 'test': [],
        'message_file': msg, 'title_file': title, 'body_file': body, 'smoke_ok': True, 'smoke_line': 'SMOKE-OK'}))

    calls = []

    def fake_api(method, p, body=None, tok=None, quiet=False):
        calls.append('%s %s' % (method, p))
        if method == 'GET' and p.endswith('/git/ref/heads/main'):
            return {'object': {'sha': head}}
        if method == 'GET' and '/git/ref/locks/land' in p:
            raise urllib.error.HTTPError(p, 404, 'Not Found', {}, io.BytesIO(b''))
        if method == 'GET' and '/matching-refs/' in p:
            # The fake round's number must look claimed, or the chain refuses it - which is the chain being right.
            return [{'ref': 'refs/claims/99010', 'object': {'sha': 'd' * 40}}]
        if method == 'GET' and '/git/ref/claims/99010' in p:
            return {'ref': 'refs/claims/99010', 'object': {'sha': 'd' * 40}}
        if method == 'GET' and '/git/commits/' in p and ('d' * 40) in p:
            return {'message': 'claim 99010 by w19', 'committer': {'date': '2026-12-22T16:00:00Z'}}
        if method == 'GET' and '/contents/package.json' in p:
            import base64
            blob = base64.b64encode(json.dumps({'version': '99.0.0'}).encode()).decode()
            return {'content': blob, 'encoding': 'base64'}
        if method == 'GET' and '/commits/' in p:
            return {'sha': head, 'tree': {'sha': 'b' * 40}, 'parents': [{'sha': 'a' * 40}],
                    'commit': {'tree': {'sha': 'b' * 40}, 'message': 'main'},
                    'message': 'main', 'committer': {'date': '2026-12-22T16:00:00Z'}}
        if method == 'POST' and p.endswith('/git/commits'):
            return {'sha': 'e' * 40}
        if method == 'POST' and p.endswith('/git/refs'):
            return {'ref': 'refs/locks/land'}
        if method == 'DELETE':
            return {}
        if method == 'GET' and '/git/ref/tags/' in p:
            return {'ref': 'refs/tags/v99.0', 'object': {'sha': 'c' * 40}}
        raise AssertionError('unexpected call %s %s' % (method, p))

    os.environ['VP_GUARD_SAMPLE'] = '0'
    os.environ['VP_BROWSER_SAMPLE'] = '0'
    os.environ['VP_CALL_BUDGET'] = '1200'
    os.environ.setdefault('NODE_PATH', '/home/sandbox/pw/node_modules')
    m.token = lambda: 'tok'
    m.api = fake_api

    def no_network(*a, **k):
        # The API reads and writes are faked above; the GraphQL call (the pull request) is not, and a case that got this
        # far would have gone to the real GitHub. It is refused here so no case can leave this machine.
        raise AssertionError('the harness never talks to GitHub: graphql() was reached, which means a case got past every '
                             'refusal it was written to show')
    m.graphql = no_network
    m.start_heartbeat = lambda *a, **k: None
    m.install_term_release = lambda *a, **k: None

    if case in ('undeclared', 'added'):
        # The undeclared-file refusal lives in the gate (scripts/prepush-check.sh), and --from-gate skips the gate by
        # design once a PASS report matches the tree. So these cases run the chain the way a real landing does: no report,
        # and the gate reads the tree itself.
        sys.argv = ['land.py', '--no-prep', '--repo-dir', wt, '--base', base, '--branch', 'w19/fake-landing',
                    '--files', files[0], '--files', files[1], '--patch', mod, '--message-file', msg,
                    '--title-file', title, '--body-file', body]
    else:
        sys.argv = ['land.py', '--from-gate', report, '--no-prep', '--repo-dir', wt]

    buf, err = io.StringIO(), io.StringIO()
    stopped, code, raised = False, None, None
    try:
        with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(err):
            m.main()
    except SystemExit as e:
        stopped, code = True, e.code
    except Exception as e:
        # A case that got past every refusal ends here rather than at one, and saying which exception it died of is the
        # whole finding - so it is reported as the run's outcome instead of a traceback.
        raised = '%s: %s' % (type(e).__name__, e)
    said = buf.getvalue() + err.getvalue()
    subprocess.run(['git', 'checkout', '--', 'rounds/NUMBERS.md'], cwd=wt, capture_output=True)
    subprocess.run(['git', 'worktree', 'remove', '--force', wt], cwd=root, capture_output=True)
    return {'stopped': stopped, 'code': code, 'said': said, 'calls': calls, 'raised': raised}


EXPECT = {
    'clean': ('already published as', 7),
    'stale': ('not at the base this landing was written against', 2),
    'undeclared': ('did not make', 3),
    'added': ('did not make', 3),
}

if __name__ == '__main__':
    case = sys.argv[1] if len(sys.argv) > 1 else 'clean'
    out = drive(case)
    if out.get('skipped'):
        print('SKIP the tip moved (%s vs %s), so there is no landing to drive' % (out['head'], out['live']))
        raise SystemExit(0)
    needle, code = EXPECT[case]
    tail = out['said'].strip().splitlines()[-1] if out['said'].strip() else '(no output)'
    if out.get('raised'):
        tail = 'no refusal: the chain raised ' + out['raised']
    ok = needle in out['said'] and out['code'] == code
    print('%s %s: exit %s, %s' % ('PASS' if ok else 'FAIL', case, out['code'], tail[:180]))
    raise SystemExit(0 if ok else 1)
