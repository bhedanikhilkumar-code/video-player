// GUARD-BUDGET: 20 s - one python driver, one throwaway tree, and it finishes in about 1 s.
//
// Round 12829 (w4): a split stack commits each round's own bytes, and refuses only when it cannot attribute them.
//
// A --from-gate finish rebuilds the rounds (12806) and has none of the per-round bytes, because those are read while the
// preps run in the gate process. It used to die on the attribute after creating the branch ref. The fix reads each
// round's own files from the tree, which is safe only because the finish has already proved the tree is the gated one -
// and refuses when two rounds name one file, because there the bytes cannot be attributed. This guard drives the reader,
// the refusal, and both byte paths, including the case where the disk and the blobs disagree.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');

const DRIVER = `
import base64, contextlib, importlib.util, io, json, os, tempfile
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

root = tempfile.mkdtemp()
def write(rel, text):
    p = os.path.join(root, rel)
    os.makedirs(os.path.dirname(p) or root, exist_ok=True)
    with open(p, 'w') as fh:
        fh.write(text)
    return p

m1 = write('m1.txt', 'Round 13031 (w4): the first round of a stack')
m2 = write('m2.txt', 'Round 13032 (w4): the second round of a stack')
write('a.txt', 'the first round wrote this\\n')
write('b.txt', 'the second round wrote this\\n')
write('gone.txt', 'deleted by the second round\\n')

disjoint = [
    {'message_file': m1, 'files': ['a.txt'], 'delete': []},
    {'message_file': m2, 'files': ['b.txt', 'gone.txt'], 'delete': ['gone.txt']},
]
shared = [
    {'message_file': m1, 'files': ['a.txt', 'both.txt']},
    {'message_file': m2, 'files': ['both.txt']},
]
ledger_shared = [
    {'message_file': m1, 'files': ['a.txt', 'rounds/NUMBERS.md']},
    {'message_file': m2, 'files': ['b.txt', 'rounds/NUMBERS.md']},
]

out = {}
out['shared_none'] = land.shared_round_files(disjoint)
out['shared_one'] = land.shared_round_files(shared)
out['shared_ledger'] = land.shared_round_files(ledger_shared)

def refusal(rounds, blobs):
    buf = io.StringIO()
    code = None
    with contextlib.redirect_stdout(buf):
        try:
            land.check_round_blobs(rounds, blobs)
        except SystemExit as e:
            code = e.code
    return code, buf.getvalue()

out['refuse_shared'] = refusal(shared, None)
out['allow_with_blobs'] = refusal(shared, [[('both.txt', b'x')], [('both.txt', b'y')]])
out['allow_disjoint'] = refusal(disjoint, None)

def steps(rounds, blobs=None):
    return [(msg, [(a['path'], base64.b64decode(a['contents']).decode()) for a in adds], delete)
            for msg, adds, delete in land.round_steps_from(root, rounds, blobs)]

out['from_disk'] = steps(disjoint)
# the disk says one thing and the blobs another: the blobs must win when they are there
out['from_blobs'] = steps(disjoint, [[('a.txt', b'from the gate\\n')], [('b.txt', b'from the gate too\\n')]])
out['single'] = steps([{'message_file': m1, 'files': ['a.txt']}])
print('RESULT ' + json.dumps(out))
`;
const run = spawnSync('python3', ['-c', DRIVER], {
  cwd: ROOT, encoding: 'utf8', timeout: 60000,
  env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: '1' }),
});
const said = String(run.stdout || '') + String(run.stderr || '');
const line = said.split('\n').filter((l) => l.startsWith('RESULT ')).pop();
assert.ok(line, 'the driver should answer: ' + said.slice(-700));
const r = JSON.parse(line.slice('RESULT '.length));

// which files two rounds share, and the one file that is exempt because the landing writes it once for the stack
assert.deepEqual(r.shared_none, [], 'rounds on different files share nothing: ' + JSON.stringify(r.shared_none));
assert.deepEqual(r.shared_one, ['both.txt'], 'a file both rounds name is shared: ' + JSON.stringify(r.shared_one));
assert.deepEqual(r.shared_ledger, [], 'the ledger is exempt: the landing writes it once for the stack, not a round: ' + JSON.stringify(r.shared_ledger));

// the refusal: it fires for the shared case, names the file, and only for that case
assert.equal(r.refuse_shared[0], 2, 'a split stack on a shared file refuses with exit 2, got ' + r.refuse_shared[0]);
assert.ok(/both\.txt/.test(r.refuse_shared[1]), 'the refusal names the file it cannot attribute: ' + r.refuse_shared[1]);
assert.ok(/one call/.test(r.refuse_shared[1]), 'and says what to do about it: ' + r.refuse_shared[1]);
assert.equal(r.allow_with_blobs[0], null, 'with the gate bytes a shared file is fine: ' + r.allow_with_blobs[1]);
assert.equal(r.allow_disjoint[0], null, 'disjoint rounds need no bytes to be attributable: ' + r.allow_disjoint[1]);

// the bytes: from the disk when there are no blobs, and each round carries only its own
assert.equal(r.from_disk.length, 2, 'two rounds, two steps: ' + r.from_disk.length);
assert.deepEqual(r.from_disk[0][1], [['a.txt', 'the first round wrote this\n']], 'round one carries only its own file: ' + JSON.stringify(r.from_disk[0][1]));
assert.deepEqual(r.from_disk[1][1], [['b.txt', 'the second round wrote this\n']], 'round two carries its file and not the deleted one: ' + JSON.stringify(r.from_disk[1][1]));
assert.deepEqual(r.from_disk[1][2], ['gone.txt'], 'the deletion travels with round two: ' + JSON.stringify(r.from_disk[1][2]));
assert.ok(r.from_disk[0][0][0].startsWith('Round 13031'), 'each commit keeps its own subject: ' + r.from_disk[0][0][0]);

// and the blobs win when they exist, because the disk holds the final content
assert.deepEqual(r.from_blobs[0][1], [['a.txt', 'from the gate\n']], 'the gate bytes are what the commit carries when there are blobs: ' + JSON.stringify(r.from_blobs[0][1]));
assert.notDeepEqual(r.from_blobs[0][1], r.from_disk[0][1], 'and they are not silently the disk copy');

// a single round is one step, unchanged
assert.equal(r.single.length, 1, 'a single round is one step: ' + r.single.length);

console.log('round 12829: a split stack commits each round\'s own bytes, and refuses only when it cannot attribute them');
