// Round 12929 (queue lane): no app change. Three measurements this lane made and did not change, written into the lane note
// so nobody repaints a control that already works: the mode row already shows which modes are on, "Alert at the end" is
// gated on the notification permission rather than dead, and in headless Chrome an unresolved requestPermission() makes a
// permission chip look dead, so a guard must grant on the context first.
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const cwd = path.resolve(process.argv[2] || '/downloads/vp');
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const quiet = (c) => { try { execSync(c, { cwd, stdio: 'ignore' }); } catch (e) {} };

quiet('git fetch origin +refs/heads/main:refs/remotes/origin/main');
quiet('git reset --hard origin/main');
const base = run('git rev-parse HEAD');

const NOTE_TITLE = '## Round 12929 - two closures and a harness fact from the queue seam';
const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'Three things this lane measured and did not change, written down so nobody repaints them.\n\n' +
'**The mode row already answers "what is on".** Measured on the tip: a chip carrying `aria-pressed="true"` reads\n' +
'`background rgba(58, 138, 119, 0.22)`, `color color(srgb .132 .314 .271)` and a 1.5px rim; a chip that is off, and every\n' +
'action chip, reads `background rgba(0, 0, 0, 0)` and `color rgb(31, 26, 28)`. Count the teal fills and you have the number\n' +
'of modes that are on. Checked for shuffle, skip-shorts, auto-next and stop-after, each switched on in turn. The actions\n' +
'carry no `aria-pressed` at all, so they stay plain by construction. No round here: the row already works.\n\n' +
'**"Alert at the end" is gated on the notification permission, not dead.** The handler turns the alert on only when\n' +
'`Notification.permission` is `granted`; when it is `default` it calls `Notification.requestPermission()` and waits for the\n' +
'answer; when it is `denied` it toasts that notifications are blocked, and round 12895 already made the label read\n' +
'"blocked" or "needs permission" rather than "on". Measured both ways on one page: with permission left at `default` the\n' +
'chip stayed "off", `aria-pressed` false, and said nothing; after granting notifications the same click read "on", set\n' +
'`aria-pressed` true, stored `prefs.qEndAlert355` and toasted "Notifications allowed."\n\n' +
'**A harness fact for the permission chips.** In headless Chrome an unresolved `requestPermission()` leaves the chip silent,\n' +
'so a guard that clicks it without granting notifications measures nothing and reads exactly like a dead handler. Grant on\n' +
'the context first - `p.context().grantPermissions(["notifications"])` - and then click for real. The download alert chip\n' +
'(round 12885) is in the same family.\n\n' +
'The shape both closures share, for the next round: a control that asks for something the person cannot give from where\n' +
'they are. In one case the app was already honest about it; in the other it had been made honest an hour earlier. Find out\n' +
'what the control is waiting for before deciding it is broken.\n';

{
  const notePath = cwd + '/docs/lane-notes/queue.md';
  const have = fs.existsSync(notePath) ? fs.readFileSync(notePath, 'utf8') : '';
  if (have.indexOf(NOTE_TITLE) >= 0) console.log('prep: docs/lane-notes/queue.md already carries the round\'s section');
  else { fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + NOTE); console.log('prep: appended the round\'s section to docs/lane-notes/queue.md'); }
}
{
  const idx = cwd + '/docs/lane-notes.md';
  let t = fs.readFileSync(idx, 'utf8');
  const m = t.match(/\| \[queue\.md\]\(lane-notes\/queue\.md\) \| (\d+) \|/);
  if (!m) throw new Error('the queue row was not found in the lane-notes index');
  const want = '| [queue.md](lane-notes/queue.md) | ' + (Number(m[1]) + 1) + ' |';
  if (t.indexOf(want) < 0) {
    t = t.replace(m[0], want);
    const total = t.match(/^(\d+) sections in all/m);
    if (!total) throw new Error('the lane-notes section total was not found');
    t = t.replace(/^(\d+) sections in all/m, String(Number(total[1]) + 1) + ' sections in all');
    fs.writeFileSync(idx, t);
    console.log('prep: the lane-notes index row for queue.md moved from ' + m[1] + ' to ' + (Number(m[1]) + 1) + ', and the total rose with it');
  } else console.log('prep: the lane-notes index already counts the round\'s section');
}

const files = [
  'docs/lane-notes.md',
  'docs/lane-notes/queue.md',
  'scripts/prep-12929.cjs',
  'scripts/land-12929.sh',
  'scripts/patch-12929.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12929.py'; });
execSync('python3 scripts/mkpatch.py scripts/patch-12929.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete none');
console.log('patch scripts/patch-12929.py');
