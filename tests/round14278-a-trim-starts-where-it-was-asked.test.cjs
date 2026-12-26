// Round 14278 (downloader): the round test, run by land.py.
//
// The assertions are in the python guard beside this file - they drive do_download against a fake yt-dlp and read the produced file back
// with ffmpeg. land.py runs a round test with node, so this is the node entry point that runs it and passes its verdict on.
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const guard = path.join(__dirname, 'round14278-a-trim-starts-where-it-was-asked_test.py');
try {
  execFileSync('python3', [guard], { stdio: 'inherit' });
} catch (e) {
  console.error('round 14278: the python guard failed - a trimmed download does not start where it was asked');
  process.exit(1);
}
console.log('PASS a trimmed download starts and ends where the person asked');
