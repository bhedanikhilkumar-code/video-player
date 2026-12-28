// Round 14313 (downloader): the round test, run by land.py.
//
// The assertions are in the python guard beside this file - they ask do_download for each container in turn, with captions, against a fake
// yt-dlp whose file carries a caption track, and read the produced file back with ffmpeg. land.py runs a round test with node, so this is
// the node entry point that runs it and passes its verdict on.
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const guard = path.join(__dirname, 'round14313-a-converted-download-keeps-its-captions_test.py');
try {
  execFileSync('python3', [guard], { stdio: 'inherit' });
} catch (e) {
  console.error('round 14313: the python guard failed - a converted download does not keep its captions');
  process.exit(1);
}
console.log('PASS a converted download keeps its captions');
