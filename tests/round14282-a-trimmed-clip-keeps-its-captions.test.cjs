// Round 14282 (downloader): the round test, run by land.py.
//
// The assertions are in the python guard beside this file - they drive do_download against a fake yt-dlp whose file carries a caption
// track, and read the produced file back with ffmpeg. land.py runs a round test with node, so this is the node entry point that runs it
// and passes its verdict on.
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const guard = path.join(__dirname, 'round14282-a-trimmed-clip-keeps-its-captions_test.py');
try {
  execFileSync('python3', [guard], { stdio: 'inherit' });
} catch (e) {
  console.error('round 14282: the python guard failed - a trimmed clip does not keep the captions it was saved with');
  process.exit(1);
}
console.log('PASS a trimmed clip keeps the captions it was saved with');
