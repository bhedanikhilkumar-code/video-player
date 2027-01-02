// Round 8912 (worker 4), tooling: the class behind round 8908's break.
//
// 8908 added a warning to main() one statement above the line that assigned `root`, and every landing since died with
// UnboundLocalError before the gate - sixteen lanes blocked. Its own test called round_warning() directly, so it could
// never see that main() hands that function a name that is not assigned yet: a test built from the same understanding as
// the code cannot catch a misunderstanding.
//
// This is the structural check instead. It reads main()'s own top-level statements in order and refuses a read of a
// local name that no earlier statement assigned. It is deliberately lenient about nesting - a name assigned inside an
// `if` counts as assigned - because the bug it exists for is the straight-line ordering one, and a check that fires on
// conditional assignment would be turned off within a night.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');

const PY = `
import ast, json

# Only the straight-line ordering matters here: a read in one top-level statement of main() of a name that no earlier
# top-level statement bound. Reads inside a nested block are not checked, and a store anywhere in a statement counts as a
# binding - that is the lenient direction, chosen because the bug this exists for (round 8908's warning reading root one
# statement above its assignment) is straight-line, and a check that fires on conditional assignment gets switched off.
COMPOUND_HEADERS = (ast.If, ast.For, ast.AsyncFor, ast.While, ast.With, ast.AsyncWith, ast.Match)

def header_nodes(stmt):
    if isinstance(stmt, (ast.If, ast.While)):
        return [stmt.test]
    if isinstance(stmt, (ast.For, ast.AsyncFor)):
        return [stmt.iter]
    if isinstance(stmt, ast.Match):
        return [stmt.subject]
    if isinstance(stmt, (ast.With, ast.AsyncWith)):
        return [i.context_expr for i in stmt.items]
    if isinstance(stmt, (ast.Try, ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
        return []
    return [stmt]

def first_reads_before_assignment(source, func='main'):
    tree = ast.parse(source)
    fn = next((n for n in ast.walk(tree) if isinstance(n, ast.FunctionDef) and n.name == func), None)
    if fn is None:
        return [{'name': func, 'line': 0, 'why': 'no such function'}]
    args = [a.arg for a in list(fn.args.args) + list(fn.args.kwonlyargs)]
    local_names = set(args)
    for node in ast.walk(fn):
        if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Store):
            local_names.add(node.id)
    assigned, bad = set(args), []
    for stmt in fn.body:
        bound_here = set()
        for node in ast.walk(stmt):
            if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Store):
                bound_here.add(node.id)
        for head in header_nodes(stmt):
            # A comprehension is its own scope: its target is not a local of main() and its body is not this statement's
            # straight-line read. Walking into one made five false positives on land.py itself (c, f, t, l, d).
            stack = [head]
            while stack:
                node = stack.pop()
                if isinstance(node, (ast.ListComp, ast.SetComp, ast.GeneratorExp, ast.DictComp)):
                    continue
                if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Load):
                    if node.id in local_names and node.id not in assigned:
                        bad.append({'name': node.id, 'line': node.lineno})
                stack.extend(ast.iter_child_nodes(node))
        assigned |= bound_here
    return bad

with open('scripts/land.py', encoding='utf8') as fh:
    real = fh.read()

# The shape that broke the desk, kept as a case: a warning that reads root before the line that assigns it.
broken = '''def main():
    args = object()
    try:
        text = open(args.message_file).read()
    except Exception:
        text = ''
    warning = round_warning(root, text)
    root = abspath(args.repo_dir)
    return warning
'''
fixed = ('def main():' + chr(10) +
         '    args = object()' + chr(10) +
         '    root = abspath(args.repo_dir)' + chr(10) +
         '    try:' + chr(10) +
         '        text = open(args.message_file).read()' + chr(10) +
         '    except Exception:' + chr(10) +
         '        text = ""' + chr(10) +
         '    warning = round_warning(root, text)' + chr(10) +
         '    return warning' + chr(10))
print(json.dumps({
    'land_py': first_reads_before_assignment(real),
    'broken': first_reads_before_assignment(broken),
    'fixed': first_reads_before_assignment(fixed),
}))
`;

const r = JSON.parse(execFileSync('python3', ['-c', PY], { cwd: process.cwd(), encoding: 'utf8' }).trim().split('\n').pop());

let failed = 0;
const check = (name, fn) => {
  try { fn(); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); }
};

check('main() in scripts/land.py reads no local before an earlier statement assigns it', () => {
  assert.deepEqual(r.land_py, [],
    'main() reads a local before it is assigned: ' + JSON.stringify(r.land_py));
});

check('the check catches the shape that broke the desk', () => {
  assert.equal(r.broken.length, 1, 'the 8908 shape was not caught: ' + JSON.stringify(r.broken));
  assert.equal(r.broken[0].name, 'root', 'and it names the variable: ' + JSON.stringify(r.broken[0]));
  assert.ok(r.broken[0].line > 0, 'and the line: ' + JSON.stringify(r.broken[0]));
});

check('and it passes the same function once the assignment is moved above the read', () => {
  assert.deepEqual(r.fixed, [], 'the corrected shape was still refused: ' + JSON.stringify(r.fixed));
});

if (failed) { console.log(failed + ' check(s) failed'); process.exit(1); }
console.log('all checks passed');
