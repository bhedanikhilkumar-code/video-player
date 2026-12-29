// Round 15530 (w12): a run killed with SIGKILL stops, instead of leaving its browser driving on.
//
// Measured on this box: `kill -9` on a guard's node process killed the thing watching the run and nothing else - 20 chrome
// processes, 4 crashpad handlers and the subreaper wrapper were still alive 72 seconds later, and when that tree finally exits
// its children land on PID 1, which never reaps them. The pile w3 counted is made of exactly this: a browser nobody is reading
// keeps running, then becomes zombies.
//
// The wrapper asks the kernel to tell it when its parent dies (PR_SET_PDEATHSIG), and the SIGTERM handler it already had
// forwards that to the run, which closes its browser and exits. The measurement is the browser: start a real guard, kill its
// node process outright, and watch /proc until no chrome is left. Without the fix the count stays up for as long as the
// killed run would have taken; with it the browser is gone in a few seconds.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const liveChrome = () => {
  let n = 0;
  for (const name of fs.readdirSync('/proc')) {
    if (!/^[0-9]+$/.test(name)) continue;
    try {
      const st = fs.readFileSync('/proc/' + name + '/stat', 'utf8');
      const comm = st.slice(st.indexOf('(') + 1, st.lastIndexOf(')'));
      if (!/chrome/.test(comm)) continue;
      if (st[st.lastIndexOf(')') + 2] === 'Z') continue;
      n += 1;
    } catch (e) {}
  }
  return n;
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const root = path.resolve(__dirname, '..');
  const before = liveChrome();
  const child = spawn(process.execPath, ['tests/round13744-restore-does-not-restart-the-page.browser.cjs'],
    { cwd: root, stdio: 'ignore', detached: true });
  let up = 0;
  for (let i = 0; i < 30; i++) {
    await sleep(1000);
    up = liveChrome();
    if (up > before + 2) break;
  }
  assert.ok(up > before + 2, 'a browser is running before the kill (' + before + ' -> ' + up + ')');
  await sleep(3000);
  up = liveChrome();
  assert.ok(up > before + 2, 'and it is still there three seconds later, so the kill lands on a run that is working (' + up + ')');
  try { process.kill(child.pid, 'SIGKILL'); } catch (e) {}
  let left = up;
  for (let i = 0; i < 25; i++) {
    await sleep(1000);
    left = liveChrome();
    if (left <= before + 2) break;
  }
  assert.ok(left <= before + 2, 'the killed run leaves no browser behind: ' + before + ' before, ' + up + ' while it ran, ' + left + ' after the kill');
  console.log('PASS a run killed with SIGKILL stops: chrome ' + before + ' -> ' + up + ' -> ' + left + ' (it used to stay up for minutes)');
})();
