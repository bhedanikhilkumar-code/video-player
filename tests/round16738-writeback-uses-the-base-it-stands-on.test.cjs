// Round 16738 (w4): the guard is python, because the tool it drives is python. This runs it with the interpreter the desk
// sets (VP_PYTHON) or python3, and passes its exit code through - a node test file is what a landing runs, so the proof
// itself lives beside it and is read here.
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const py = process.env.VP_PYTHON || 'python3';
const r = spawnSync(py, [path.join(__dirname, 'round16738-writeback-uses-the-base-it-stands-on_test.py')], { stdio: 'inherit' });
process.exit(r.status === null ? 1 : r.status);
