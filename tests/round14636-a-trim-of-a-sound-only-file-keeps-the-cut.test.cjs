// Round 14636: the guard is python, because the server is python. This runs it with the interpreter that has the server's own
// requirements - VP_PYTHON when the desk sets one, python3 otherwise - and passes its exit code through. unittest writes to stderr,
// so the status is what is read here and not the output.
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const py = process.env.VP_PYTHON || 'python3';
const r = spawnSync(py, [path.join(__dirname, 'round14636-a-trim-of-a-sound-only-file-keeps-the-cut_test.py')], { stdio: 'inherit' });
process.exit(r.status === null ? 1 : r.status);
