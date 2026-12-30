// Round 14207 (downloader): the round test, run by land.py.
//
// The assertions are in the python guard beside this file, because the server is python and they drive do_download itself. land.py runs
// a round test with node, so this is the node entry point that runs it and passes its verdict on.
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const guard = path.join(__dirname, 'round14207-the-shape-is-read-from-the-file_test.py');
try {
  execFileSync('python3', [guard], { stdio: 'inherit' });
} catch (e) {
  console.error('round 14207: the python guard failed - the shape is not being read from the file');
  process.exit(1);
}
console.log('PASS the shape of the file is read from the file itself');
