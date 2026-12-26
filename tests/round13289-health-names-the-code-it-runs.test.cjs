// Round 13289: the guard for /health is python, because the server is python. This runs it with the interpreter that has the
// server's own requirements - VP_PYTHON when the desk sets one, python3 otherwise - and passes its exit code through.
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const py = process.env.VP_PYTHON || 'python3';
const r = spawnSync(py, [path.join(__dirname, 'round13289-health-names-the-code-it-runs_test.py')], { stdio: 'inherit' });
process.exit(r.status === null ? 1 : r.status);
