// Round 13797 (w4): a refused lock read says why instead of raising NameError.
//
// From main, on w9's 23:53 landing: refused 403 with the budget at zero, and land.py died with "NameError: name 'raw' is not
// defined" inside refusal_note on the POST /git/refs path - a traceback instead of the sentence, at the refusal a lane is most
// likely to meet. This drives acquire_lock() with a refused lock read, and sweeps every refusal_note call site for arguments that
// are not bound where they are used. On the base the drive dies with the NameError w9 saw, and the sweep finds the same site.
// GUARD-BUDGET: 60 s
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');

const probe = `
import ast, importlib.util, io, json, sys, threading, time, urllib.error
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

# 1. The static sweep: every refusal_note(...) call must name things its own function binds.
src = open(${JSON.stringify(land)}, encoding='utf-8').read()
tree = ast.parse(src)
bad = []
for fn in [n for n in ast.walk(tree) if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef))]:
    bound = set()
    for node in ast.walk(fn):
        if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Store):
            bound.add(node.id)
        if isinstance(node, ast.arg):
            bound.add(node.arg)
        if isinstance(node, ast.ExceptHandler) and node.name:
            bound.add(node.name)
        if isinstance(node, (ast.comprehension,)):
            for sub in ast.walk(node.target):
                if isinstance(sub, ast.Name):
                    bound.add(sub.id)
    for node in ast.walk(fn):
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id == 'refusal_note':
            for arg in node.args:
                if isinstance(arg, ast.Name) and arg.id not in bound and arg.id not in dir(__builtins__) and arg.id not in globals():
                    bad.append({'function': fn.name, 'line': node.lineno, 'name': arg.id})
r = {'unbound': bad}

# 2. The behaviour: a lock read refused 403 must print a sentence, not raise.
CALLS = []
def fake_api(method, path, body=None, tok=None, quiet=False):
    CALLS.append(method + ' ' + path)
    if path.endswith('/git/ref/heads/main'):
        return {'object': {'sha': 'a' * 40}}
    if path.endswith('/commits/' + 'a' * 40):
        return {'commit': {'tree': {'sha': 'b' * 40}}}
    if path.endswith('/git/commits') and method == 'POST':
        return {'sha': 'c' * 40}
    if path.endswith('/git/refs') and method == 'POST':
        raise urllib.error.HTTPError(path, 422, 'Reference already exists', {}, None)
    if '/git/ref/' in path and method == 'GET':
        raise urllib.error.HTTPError(path, 403, 'rate limit', {'x-ratelimit-remaining': '0', 'x-ratelimit-limit': '5000'}, io.BytesIO(b'{"message":"API rate limit exceeded"}'))
    return {}
m.api = fake_api
m.api.__module__ = m.__name__
m.api.__name__ = 'api'
m.LOCK_POLL = 0.2
m.lock_wait_budget = lambda elapsed: 2.0
m.CALL_STARTED = time.monotonic()
class Tee(object):
    def __init__(self, real):
        self.real = real
        self.buf = io.StringIO()
    def write(self, s):
        self.buf.write(s)
        self.real.write(s)
        return len(s)
    def flush(self):
        self.real.flush()
tee = Tee(sys.stdout)
sys.stdout = tee
out = {}
def run():
    try:
        out['sha'] = m.acquire_lock('tok', 'w14', root='.')
    except SystemExit as e:
        out['stopped'] = str(e.code)
    except BaseException as e:
        out['error'] = type(e).__name__ + ': ' + str(e)
t = threading.Thread(target=run, daemon=True)
t.start()
t.join(8)
out['returned'] = not t.is_alive()
out['said'] = tee.buf.getvalue()
r.update(out)
print('PROBE' + json.dumps(r))
`;
const p = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 30000 });
const line = (p.stdout || '').split('\n').filter((l) => l.startsWith('PROBE')).pop();
assert.ok(line, 'the probe printed no result: ' + ((p.stdout || '') + (p.stderr || '')).slice(0, 900));
const r = JSON.parse(line.slice(5));

// The behaviour first: a refused lock read must produce a sentence.
assert.ok(!r.error || !/NameError/.test(r.error), 'a refused lock read died in the handler that exists to explain it: ' + r.error);
assert.ok(/403|rate limit|budget/i.test(r.said || ''), 'a refused lock read printed no sentence about the refusal: ' + (r.said || '').slice(0, 500));

// And no refusal_note call site may pass a name its function does not bind.
assert.deepEqual(r.unbound, [], 'refusal_note is called with names that are not bound where it is called: ' + JSON.stringify(r.unbound));

console.log('PASS a lock read refused 403 prints the refusal instead of raising NameError, and every refusal_note call site '
  + 'names something its own function binds');
