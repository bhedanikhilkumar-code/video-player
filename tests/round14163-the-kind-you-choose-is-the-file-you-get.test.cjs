// Round 14163 (downloader): the round test, run by land.py.
//
// The assertions live in the python guard beside this file, because the server is python: they drive do_download itself against a
// fake yt-dlp that writes a real file. land.py runs a round test with node, so this is the node entry point that runs it and passes
// its verdict on - the same shape the gate uses for the python guards in tests/.
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const guard = path.join(__dirname, 'round14163-the-kind-you-choose-is-the-file-you-get_test.py');
try {
  execFileSync('python3', [guard], { stdio: 'inherit' });
} catch (e) {
  console.error('round 14163: the python guard failed - the kind a person chooses is not the file they get');
  process.exit(1);
}
console.log('PASS the kind you choose is the file you get, on both paths and in the sentences');
