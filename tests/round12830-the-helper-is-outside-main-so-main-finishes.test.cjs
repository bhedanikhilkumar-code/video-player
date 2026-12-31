// GUARD-BUDGET: 20 s - one python driver over the file's own syntax tree, and it finishes in about 1 s.
//
// Round 12830 (w4): the stack helper lives outside main(), so main() runs to its end and commits.
//
// 12829 put round_steps_from at column 0 in the middle of main(). A def at column 0 ends the function it is written
// inside, so main() stopped there: push_and_merge and merge_once became nested inside the helper, never called, and a
// landing took its lock, ran its tests, and exited 0 without committing - three times, silently. The gate parses the
// file and it parsed: this is a shape nothing checked. So the guard checks the shape: where main() ends, what it holds,
// and that the helper holds no functions of its own.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');

const DRIVER = `
import ast, importlib.util, json, os, tempfile
text = open(${JSON.stringify(LAND)}, encoding='utf-8').read()
tree = ast.parse(text)
top = {n.name: n for n in tree.body if isinstance(n, ast.FunctionDef)}
main = top.get('main')
helper = top.get('round_steps_from')
out = {}
out['total'] = len(text.splitlines())
out['main_end'] = main.end_lineno if main else None
out['main_holds'] = [n.name for n in (main.body if main else []) if isinstance(n, ast.FunctionDef)]
out['helper_top'] = helper is not None
out['helper_holds'] = [n.name for n in (helper.body if helper else []) if isinstance(n, ast.FunctionDef)]
out['top_level'] = len(top)
# Round 16916 (w4): what follows main() at module level, and whether the runner is what calls it. The old check measured the
# distance to the end of the file, which a runner after main makes false without anything being wrong.
out['after_main'] = [n.name for n in tree.body
                     if isinstance(n, ast.FunctionDef) and main and n.lineno > main.end_lineno]
out['nested_elsewhere'] = [n.name for n in tree.body
                           if isinstance(n, ast.FunctionDef) and n.name != 'main'
                           and any(getattr(c, 'name', '') in ('push_and_merge', 'merge_once')
                                   for c in n.body if isinstance(c, ast.FunctionDef))]
runner = top.get('run_main')
out['runner_calls_main'] = bool(runner) and any(isinstance(n, ast.Call) and getattr(n.func, 'id', '') == 'main'
                                                for n in ast.walk(runner))

# and the helper still does its job on a real tree, because a shape check alone would pass on a helper that was moved
# and emptied
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)
root = tempfile.mkdtemp()
with open(os.path.join(root, 'a.txt'), 'w') as fh:
    fh.write('one\\n')
with open(os.path.join(root, 'm.txt'), 'w') as fh:
    fh.write('Round 1 (w4): a round\\n')
steps = land.round_steps_from(root, [{'message_file': os.path.join(root, 'm.txt'), 'files': ['a.txt']}])
out['steps'] = [(s[0][0], [a['path'] for a in s[1]]) for s in steps]
print('RESULT ' + json.dumps(out))
`;
const run = spawnSync('python3', ['-c', DRIVER], {
  cwd: ROOT, encoding: 'utf8', timeout: 60000,
  env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: '1' }),
});
const said = String(run.stdout || '') + String(run.stderr || '');
const line = said.split('\n').filter((l) => l.startsWith('RESULT ')).pop();
assert.ok(line, 'the driver should answer: ' + said.slice(-600));
const r = JSON.parse(line.slice('RESULT '.length));

assert.ok(r.main_end, 'main() is defined at module level');
// Round 16916 (w4): a runner after main() is a shape, not a short main(). What must be true is that nothing else follows main
// at module level - a second function there is exactly the stray def this round exists for - and that the runner is what calls it.
assert.deepEqual(r.nested_elsewhere, [],
  'no other top-level function holds push_and_merge or merge_once - a def at column 0 inside main() puts them there, which is ' +
  'the shape this round exists for: ' + JSON.stringify(r.nested_elsewhere));
assert.equal(r.runner_calls_main, true,
  'and the runner is what calls main(), so a crash still reports where a bare call at the bottom would not: ' + String(r.runner_calls_main));
assert.ok(r.main_holds.includes('push_and_merge'), 'main() holds push_and_merge: ' + JSON.stringify(r.main_holds));
assert.ok(r.main_holds.includes('merge_once'), 'main() holds merge_once: ' + JSON.stringify(r.main_holds));
assert.ok(r.helper_top, 'round_steps_from is at module level');
assert.deepEqual(r.helper_holds, [], 'and it holds no functions of its own: ' + JSON.stringify(r.helper_holds));
assert.deepEqual(r.steps, [['Round 1 (w4): a round', ['a.txt']]], 'and it still builds a round from the tree: ' + JSON.stringify(r.steps));

console.log('round 12830: the stack helper lives outside main, so main() runs to its end');
