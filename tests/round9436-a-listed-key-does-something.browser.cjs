// Round 9436: a guard for the other direction of the Keyboard shortcuts list - every key a row names still does
// something.
//
// Round 9435 checked that every action the Customize shortcuts card offers has a row. This checks the rows
// themselves: press the key a row prints and something a person can see has to change. A row that names a key the
// app has stopped listening to is the "button that lies" shape, and it is the half nobody can see from the list.
//
// Only the rows with no condition are pressed - "with a link open" rows are covered by the round 9334-9338 pins -
// and the page has a stubbed embed loaded, so the player's own keys have something to act on. This is a guard: it
// passes on main.
//
// sc1 (Space / K, play and pause) is left out on purpose: the stub embed has no media clock and never reports
// playback, so neither the play button's words nor the page's playing flag can move, and a guard that pressed it
// would report a lie that only the fixture tells.
const assert = require('node:assert/strict');
const { stubYouTube } = require('./youtube-stub-9332.cjs');

// The rows with no condition on them, and the key each one prints.
const CASES = [
  ['j', 'sc3 back 10'], ['l', 'sc3 forward 10'],
  ['m', 'sc5 mute'], ['f', 'sc5 full screen'], ['r', 'sc5 loop'], ['n', 'sc5 next in queue'],
  ['c', 'sc7 subtitles'],
  ['d', 'sc21 theme'],
  ['u', 'sc20 back to the last seek'],
  ['/', 'sc29 library search'],
  ['[', 'sc53 back 30'], [']', 'sc53 forward 30'],
  ['PageUp', 'sc54 back 1 minute'], ['PageDown', 'sc54 forward 1 minute'],
  ['Home', 'sc26 start'], ['End', 'sc26 end'],
  ['+', 'sc55 volume up'], ['-', 'sc55 volume down'],
  ['ArrowUp', 'sc4 volume up'], ['ArrowDown', 'sc4 volume down'],
  ['ArrowLeft', 'sc2 back'], ['ArrowRight', 'sc2 forward'],
  ['Shift+ArrowLeft', 'sc28 back 1 second'],
  ['5', 'sc6 jump to 50%'], ['0', 'sc6 jump to 0%']
];

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => {
    document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    document.getElementById('loadBtn').click();
  });
  await stubYouTube(p);
  await p.waitForTimeout(1500);

  // Everything a person could notice from a key: a control's words or pressed state, a toast, the theme, where the
  // focus went, and the playing video's own clock.
  await p.evaluate(() => {
    window.__keySnap = () => {
      const out = [];
      document.querySelectorAll('[id]').forEach((el) => {
        if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE') return;
        const ap = el.getAttribute('aria-pressed');
        const t = (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40);
        out.push(el.id + '|' + (ap === null ? '' : ap) + '|' + t + '|' + (el.hidden ? 'h' : '') + '|' + (el.classList.contains('active') ? 'a' : ''));
      });
      out.push('HTML|' + document.documentElement.className);
      out.push('FOCUS|' + ((document.activeElement && document.activeElement.id) || ''));
      out.push('PLAY|' + (window.playing ? '1' : '0'));
      out.push('TIME|' + (typeof window.curTime === 'number' ? window.curTime.toFixed(1) : ''));
      return out.join('\n');
    };
  });

  // sc18 promises the focus: G moves it to the Jump to time box, which no snapshot of words and states shows.
  await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  await p.keyboard.press('g');
  await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => (document.activeElement && document.activeElement.id) || ''), 'jumpInput', 'G moves the focus to the Jump to time box');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(200);

  const silent = [];
  for (const [key, row] of CASES) {
    // sc20 undoes the last seek, so it needs a seek to undo before it can show anything.
    if (key === 'u') { await p.keyboard.press('ArrowRight'); await p.waitForTimeout(700); }
    await p.evaluate(() => {
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      window.__beforeKey = window.__keySnap();
    });
    await p.keyboard.press(key);
    await p.waitForTimeout(700);
    const changed = await p.evaluate(() => {
      const before = new Set(window.__beforeKey.split('\n'));
      return window.__keySnap().split('\n').some((line) => !before.has(line));
    });
    if (!changed) silent.push(key + ' (' + row + ')');
    // A key may open a box or a sheet; the next key should start from the page again.
    await p.keyboard.press('Escape');
    await p.waitForTimeout(150);
  }

  assert.deepEqual(silent, [], 'every key a row names still does something; silent: ' + JSON.stringify(silent));
  console.log('Round 9436: all ' + CASES.length + ' unconditional keys a row names still do something (play/pause left out: the stub reports no playback)');
  process.exit(0);
});
