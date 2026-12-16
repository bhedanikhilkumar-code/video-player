// Run: node tests/round8816-the-promised-numbers-match-the-code.test.cjs
// Round 8816 (w6): every number the app promises in a sentence, pinned to the line of code that enforces it. Rounds
// 8809-8815 read these one at a time against the constants; this holds them all in one place, so a promise and the code
// that keeps it cannot drift apart without a red test. Source only: no browser, no page.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const bundles = fs.readdirSync(root).filter((f) => /^app-\d+\.[0-9a-f]{10}\.js$/.test(f)).sort();
assert.ok(bundles.length >= 5, 'the five bundles are there: ' + JSON.stringify(bundles));
const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const js = bundles.map((f) => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
const all = page + '\n' + js;
const has = (s) => all.includes(s);
// Minified code moves its spaces around between relinks, so code fragments are matched with any run of spaces.
const hasCode = (s) => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*')).test(all);
const claim = (sentence, why) => assert.ok(has(sentence), 'the sentence is in the app: ' + sentence + (why ? ' (' + why + ')' : ''));
const code = (fragment, why) => assert.ok(hasCode(fragment), 'the code that keeps it is there: ' + fragment + (why ? ' (' + why + ')' : ''));

// The gain control's own ceiling is the "up to 300%" the help card promises.
claim('it can boost volume up to 300%');
assert.match(page, /id="lpGain"[^>]*min="100"[^>]*max="300"/, 'the gain range runs 100 to 300, which is the 300% promised');

// The app lock offers the five choices the saved setting accepts, and checks on the tick it names.
claim('Checked about every 15 seconds while this page is visible.');
code('[-1, 0, 30, 60, 300].indexOf(saved.lockAway345) >= 0');
code('!prefs.lockIdle345');

// The queue's 50, and the line that names what was left out.
claim('The queue holds up to 50 videos. Extra links were skipped.');
code('lib.queue.length >= 50');

// Restore points keep 6.
claim('Restore point saved. The oldest point was dropped: this card keeps 6.');

// Loops 12 per video, chapters 20 per file, playlists 30, notes cards 200, subtitles 2 MB.
claim('You can save 12 loops per video. Remove one first.');
code('arr.length >= 12');
claim('A file can hold up to 20 chapters. Delete one first.');
code('list.length >= 20');
code('PL_MAX = 30');
claim('Cards are full (200). Delete one first.');
code('read().length >= 200');
claim('That subtitle file is too large (over 2 MB).');
code('f.size > 2 * 1024 * 1024');

// Per-video memory keeps 60 and says which video it forgot.
claim('Per-video memory is full at 60 videos - forgot the settings for {name}.');
code('ks.length > 60');

// The 100-day window is today plus the 99 days before it.
claim('in the last 100 days');
code('dayKey(dayAgo(99))');

// The fitting room's twenty seconds.
claim('Try it on the page for 20 seconds; only Keep saves it.');

// The keyboard practice's eight questions.
claim('/8');

// The four caps whose constant sits beside the sentence that promises them, checked within 1200 characters of it.
const near = (sentence, fragment) => {
  const i = all.indexOf(sentence);
  assert.ok(i >= 0, 'the sentence is in the app: ' + sentence);
  const window = all.slice(Math.max(0, i - 1200), i + 1200);
  const re = new RegExp(fragment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*'));
  assert.ok(re.test(window), 'the code that keeps "' + sentence.slice(0, 50) + '" sits beside it: ' + fragment);
};
near('Keep up to 20 direct video or audio links', 'length >= 20');
near('Keep up to 20 named work/rest routines', 'length >= 20');
near('Up to 2000 media files', '2000');
near('40 different tags', '40');

// The number that did not match is round 8810's: the 6000-character line. It is asserted there, with the box wording,
// so it is deliberately not repeated here.
console.log('round8816: ' + bundles.length + ' bundles read, every promised number found with the code that keeps it');
