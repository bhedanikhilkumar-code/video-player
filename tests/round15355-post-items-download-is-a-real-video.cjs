// Round 15355 (downloader): the two download guards for a post's picked item hand the app a file a person could play.
// They used to write one byte to out.mp4. Round 14207 reads the shape of a download from the file itself, so a one-byte file
// has no video stream and both guards died with no_video while the app was right - the fixture was measuring itself. This runs
// the whole post-items suite and insists the two download guards are green, with no no_video anywhere in it.
const { spawnSync } = require('child_process');
const path = require('path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const run = spawnSync('python3', ['-m', 'unittest', 'tests.post_items_test', '-v'],
  { cwd: root, encoding: 'utf8', timeout: 240000, env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
const out = (run.stdout || '') + (run.stderr || '');
assert.equal(run.status, 0, 'the post-items suite passes, so the download guards prove the pick and not their own fixture:\n' + out.slice(-2000));
assert.match(out, /test_a_download_asks_the_extractor_for_the_picked_item \(.*\) \.\.\. ok/,
  'the picked item is the one the extractor is asked for:\n' + out.slice(-2000));
assert.match(out, /test_a_download_without_a_pick_asks_for_no_particular_item \(.*\) \.\.\. ok/,
  'a download with no pick asks for no particular item:\n' + out.slice(-2000));
assert.equal(/no_video/.test(out), false, 'the fake site hands back a real clip, so no guard is refused for having no video:\n' + out.slice(-2000));
console.log('A post download is driven with a real clip and the picked item is the one asked for, with no file refused as sound only.');
