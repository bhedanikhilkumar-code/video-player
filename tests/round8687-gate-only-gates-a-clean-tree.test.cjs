// Round 8687: a lane could not ask "is main's tip green under the gate" without manufacturing a change. --gate-only still demanded a
// patch module declaring the base hash of every file it named, so on a tree that already matched its base it aborted before the gate
// ran. Nothing is committed on that path, so there is nothing for a stale copy to land in.
// This calls the real preflight both ways: with committing=False it must pass a file it would otherwise refuse, and with the default
// it must still refuse that same file - otherwise the relaxation would have removed the check instead of scoping it.
const assert = require('assert');
const {execFileSync} = require('child_process');

const PY = `
import sys, io, json, contextlib, subprocess
sys.path.insert(0, 'scripts')
import importlib.util
spec = importlib.util.spec_from_file_location('land', 'scripts/land.py')
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
base = subprocess.run(['git', 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()

def run(committing):
    buf = io.StringIO(); code = None
    with contextlib.redirect_stdout(buf):
        try:
            m.preflight('.', base, [], ['docs/guard-discipline.md'], '/tmp/no-markers-here', committing=committing)
        except SystemExit as e:
            code = e.code
    return {'printed': buf.getvalue(), 'exit': code}

print(json.dumps({'gate_only': run(False), 'commit': run(True)}))
`;

const r = JSON.parse(execFileSync('python3', ['-c', PY], {cwd: process.cwd(), encoding: 'utf8'}).trim().split('\n').pop());

// 1. Gate-only: the same file that a commit would need a declaration for passes, and it says why.
assert.strictEqual(r.gate_only.exit, null, '--gate-only still refused an unchanged file (exit ' + r.gate_only.exit + ')');
assert.ok(/--gate-only commits nothing, so the patch module is not asked/.test(r.gate_only.printed), 'it did not say why the declaration was skipped: ' + r.gate_only.printed);
console.log('PASS the gate-only path passes a file it would otherwise need a declaration for, and says why');

// 2. The commit path still refuses that file - the check is scoped, not removed.
assert.strictEqual(r.commit.exit, 4, 'the commit path stopped refusing an undeclared file (exit ' + r.commit.exit + ')');
// Round 13631 (w9-notes): the refusal's wording moved - a landing with no patch module at all now says "no patch module was
// given to this landing, so nothing declares a base hash and every file would be refused one by one" - while the behaviour
// this case exists for did not: the commit path still refuses (exit 4) and still names the declaration that is missing.
assert.ok(/declares a base hash/.test(r.commit.printed), 'the commit path no longer names the missing declaration: ' + r.commit.printed);
console.log('PASS the commit path still refuses the same file with the same sentence');
