// Round 14517 (downloader): the python guard beside this file, run from the node suite.
// unittest writes its result to stderr, so the exit status is what is checked - not a word on stdout.
const { execFileSync } = require('node:child_process');
const path = require('node:path');
try {
  execFileSync('python3', [path.join(__dirname, 'round14517-a-trim-past-the-end-is-refused_test.py')], { encoding: 'utf8', stdio: 'pipe' });
  console.log('ok - a trim past the end is refused, a valid range keeps its frames, and an end past the clip is cut at the end');
} catch (e) {
  console.error((e.stdout || '') + (e.stderr || ''));
  process.exit(1);
}
