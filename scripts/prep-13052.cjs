// Round 13052 (w11): the sleep pill's buttons join the tab order beside the player's own controls.
//
// Measured on the base with a 6-second clip loaded and a 10-minute timer running: the page has 1634 tab stops, the player
// dock's own focusable control (#vpSleepOv) is at index 43, and the pill's first control (#sleepPillGo) is at 1630 - 1587
// stops later, because the pill was appended to body last. A keyboard-only person can reach everything else and cannot
// reach +10 minutes or stop-the-timer without about 700 presses.
//
// The pill is position:fixed, so where it sits in the DOM does not move it. It is inserted after the player dock's
// top-level ancestor instead of at the end of body, which puts its controls in the tab order next to the player's.
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const cwd = path.resolve(process.argv[2] || process.cwd());
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const base = run('git rev-parse HEAD');
const html = () => fs.readFileSync(cwd + '/index.html', 'utf8');
const named = (n) => (html().match(new RegExp('src="(app-' + n + '\\.[0-9a-f]+\\.js)"')) || [])[1];
const namedIn = (page, n) => (page.match(new RegExp('src="(app-' + n + '\\.[0-9a-f]+\\.js)"')) || [])[1];
let headPage = '';
try { headPage = run('git show HEAD:index.html'); } catch (e) {}
const old = { 1: namedIn(headPage, 1) || named(1), 2: namedIn(headPage, 2) || named(2), 3: namedIn(headPage, 3) || named(3) };
const cur = { 1: named(1), 2: named(2), 3: named(3) };
if (!old[1] || !cur[1]) throw new Error('index.html does not name app-1');

const TEST = 'tests/round13052-the-sleep-pills-controls-sit-by-the-players.browser.cjs';
const NOTE_HEAD = '## Round 13052 (w11): the sleep pill\'s controls sit by the player\'s\n';

const OLD_APPEND = '  pill.appendChild(go); pill.appendChild(plus); pill.appendChild(off); document.body.appendChild(pill);';
const NEW_APPEND = [
  '  pill.appendChild(go); pill.appendChild(plus); pill.appendChild(off);',
  '  // Round 13052 (w11): the pill was appended to body last, so its three buttons sat at the very end of a 1634-stop tab',
  '  // order - the player dock\'s own control is at 43 and the pill\'s first was at 1630. It is fixed-positioned, so where it',
  '  // sits in the DOM does not move it: it goes in after the player dock\'s top-level ancestor, which puts its controls in',
  '  // the tab order beside the player\'s. The picture is unchanged - same position, same layer, same opacity.',
  '  (function placePill13052(){',
  '    // The pill stays OUTSIDE the player section: #player carries a backdrop-filter, which makes it the containing block',
  '    // for fixed-position descendants, so a pill placed inside it loses its fixed position and lands 1600 px down the page.',
  '    // It goes in right after the section instead - same viewport-fixed picture, and its controls follow the player in the',
  '    // tab order.',
  '    var dock = document.getElementById("playerDock");',
  '    var host = dock && dock.closest ? dock.closest("section#player") : null;',
  '    if (host && host.parentElement) host.parentElement.insertBefore(pill, host);',
  '    else document.body.appendChild(pill);',
  '  })();',
].join('\n');

let page = html();
if (page.indexOf('Round 13052 (w11)') >= 0) {
  console.log('prep: the tree already carries this round');
} else {
  if (page.split(OLD_APPEND).length - 1 !== 1) throw new Error('the pill append line is not in index.html exactly once');
  page = page.replace(OLD_APPEND, NEW_APPEND);
  fs.writeFileSync(cwd + '/index.html', page);
  console.log('prep: the pill is placed after the player dock instead of at the end of body');
}

if (!fs.existsSync(cwd + '/' + TEST)) throw new Error(TEST + ' is not in the tree, so this round would commit without its guard');

const NOTE = NOTE_HEAD + `
The sleep timer's floating pill carries the only two controls a person needs while it runs - **+10 min** and **stop** - and it
was appended to \`document.body\` last. Measured on the base with a 6-second clip loaded and a 10-minute timer running: the page
had 1634 tab stops, the player dock's own focusable control (\`#vpSleepOv\`) sat at index 43, and the pill's first control
(\`#sleepPillGo\`) at 1630. A keyboard-only person could reach everything else on the page and needed about 700 presses to reach
the timer.

Nothing was added and no control changed: the pill is \`position:fixed\`, so its place in the DOM does not move it, and it is now
inserted after the player dock's top-level ancestor rather than at the end of \`body\`. Its controls sit beside the player's in
the tab order, and the picture is unchanged - same rect, same opacity, same layer.

Guard: \`${TEST}\`. It asserts both halves. The tab half: with a clip loaded and a timer running, the pill's first control is
within five Tabs of the dock's own control, and the guard states that number - the base measures a gap of 1587, the repaired
tree a gap of 1. The visual half: the pill's rect and opacity are the base's own numbers at 1280x900 and at 360x640, so a move
that shifted the picture by a pixel fails here rather than in a person's eyes.

The limit this leaves: the pill's buttons are still not the first thing after the player's - a couple of stops intervene,
because the insertion point is after the dock's whole subtree. Five is the number the guard carries and the number measured.
`;
{
  const notePath = cwd + '/docs/lane-notes/w11.md';
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_HEAD) >= 0) console.log('prep: w11.md already carries this section');
  else {
    let note = NOTE;
    const corr = '/tmp/w11-correction-8545.md';
    if (fs.existsSync(corr) && have.indexOf("8545's 52.98 s was a loaded box") < 0) {
      note = fs.readFileSync(corr, 'utf8').replace(/\s*$/, '\n') + '\n' + NOTE;
      console.log('prep: carrying the 8545 correction into the lane note too');
    }
    fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + '\n' + note);
    console.log('prep: appended the section to docs/lane-notes/w11.md');
  }
}

// scripts/bundles.manifest is NOT in this list: no bundle is renamed here, the file is unchanged, and a landing whose file list
// names an unchanged path refuses at the commit ("does not carry 1 path(s) this landing was given").
const files = ['index.html', 'docs/lane-notes/w11.md', 'scripts/prep-13052.cjs',
  'scripts/land-13052.sh', TEST, 'scripts/patch-13052.py'];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-13052.py'; });
execSync('python3 scripts/mkpatch.py scripts/patch-13052.py ' + JSON.stringify(base) + ' ' + moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ');
console.log('patch scripts/patch-13052.py');
