// Round 13272: the guard is python, because the server is python. This runs it with the interpreter that has the server's own
// requirements - VP_PYTHON when the desk sets one, python3 otherwise - and passes its exit code through.
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const py = process.env.VP_PYTHON || 'python3';
const r = spawnSync(py, [path.join(__dirname, 'round13272-the-server-makes-room-and-says-how-long_test.py')], { stdio: 'inherit' });
process.exit(r.status === null ? 1 : r.status);
