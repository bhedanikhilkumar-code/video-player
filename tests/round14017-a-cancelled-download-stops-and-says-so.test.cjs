// Round 14017: the guard is python, because the server is python. This runs it with the interpreter that has the server's own
// requirements - VP_PYTHON when the desk sets one, python3 otherwise - and passes its exit code through.
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const py = process.env.VP_PYTHON || 'python3';
const r = spawnSync(py, [path.join(__dirname, 'round14017-a-cancelled-download-stops-and-says-so_test.py')], { stdio: 'inherit' });
// Round 17653 (w17): exit 2 from the python side is its "this box cannot drive the server" answer (no flask). It is
// reported as not measured and ends green - a guard that did not measure is not a failed guard, and a red here sends a
// lane reading a box it could not have measured. What was not measured is named in the line below.
if (r.status === 2) {
  console.log('round14017: NOT MEASURED on this box - the cancelled-download case needs the python download server, '
    + 'which needs flask, and this box does not have it');
  process.exit(0);
}
process.exit(r.status === null ? 1 : r.status);
