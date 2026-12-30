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

// Round 9636 (w2): the pass below runs with a stubbed video open, and that is a state in which a row that needs
// something open cannot fail. The row for G printed no condition and did nothing on an empty page, and this file
// passed anyway. So the same keys are pressed once on an empty page first, before anything is loaded.
//
// A key that is silent on an empty page is not a defect by itself: the player's own keys have no clock, volume or
// queue to act on until a video is open. What is a defect is a silent key whose row does not name the state it
// needs. So the silent set has to be exactly PLAYER_ONLY below, and each entry carries the reason it may be silent.
// The check runs both ways on purpose: a new row that prints no condition and does nothing on an empty page fails
// here, and a listed row that starts working has to be taken off the list instead of quietly staying on it.
const PLAYER_ONLY = [
  ['j', 'back 10 seconds - the player clock'],
  ['l', 'forward 10 seconds - the player clock'],
  ['m', 'mute - the player volume'],
  ['f', 'full screen - the player element'],
  ['r', 'loop - the player'],
  ['n', 'next in queue - the queue of playing videos'],
  ['c', 'subtitles - the player tracks'],
  ['u', 'back to the last seek - a seek has to have happened'],
  ['[', 'back 30 seconds - the player clock'],
  [']', 'forward 30 seconds - the player clock'],
  ['PageUp', 'back 1 minute - the player clock'],
  ['PageDown', 'forward 1 minute - the player clock'],
  ['Home', 'start - the player clock'],
  ['End', 'a second before the end - the player clock'],
  ['+', 'volume up - the player volume'],
  ['-', 'volume down - the player volume'],
  ['ArrowUp', 'volume up - the player volume'],
  ['ArrowDown', 'volume down - the player volume'],
  ['ArrowLeft', 'back by the seek step - the player clock'],
  ['ArrowRight', 'forward by the seek step - the player clock'],
  ['Shift+ArrowLeft', 'back 1 second - the player clock'],
  ['5', 'jump to 50% - the player clock'],
  ['0', 'jump to 0% - the player clock']
];

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });

  // Everything a person could notice from a key: a control's words or pressed state, a toast, the theme, where the
  // focus went, and the playing video's own clock.
  const installSnap = () => p.evaluate(() => {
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
      out.push('PREFS|' + localStorage.getItem('vp-prefs.v1'));
      return out.join('\n');
    };
  });
  await installSnap();

  // Round 9636: the empty-page pass. Nothing is loaded, so a key that needs something open has nothing to act on.
  // It reads a narrower snapshot than the pass below: on a page with nothing loaded, a clock, a status line or a
  // sticky bar repainting is not the key acting, and the full-page text snapshot counts all of them. This one
  // watches what a shortcut row actually claims - the theme, the language, the focus, which panels are open, the
  // saved preferences, and whether anything is playing or has a clock.
  await p.evaluate(() => {
    window.__emptySnap = () => JSON.stringify({
      theme: document.documentElement.getAttribute('data-theme'),
      lang: document.documentElement.lang,
      focus: (document.activeElement && document.activeElement.id) || '',
      details: [...document.querySelectorAll('details')].map((d) => (d.open ? 1 : 0)).join(''),
      prefs: localStorage.getItem('vp-prefs.v1'),
      play: window.playing ? 1 : 0,
      time: typeof window.curTime === 'number' ? window.curTime.toFixed(1) : '',
      status: [...document.querySelectorAll('[role=status]')].map((n) => (n.textContent || '').trim()).join('|')
    });
  });
  const silentOnEmpty = [];
  for (const [key, row] of CASES) {
    await p.evaluate(() => {
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      window.scrollTo(0, 0);
      window.__beforeKey = window.__emptySnap();
    });
    await p.keyboard.press(key);
    await p.waitForTimeout(150);
    const changed = await p.evaluate(() => window.__emptySnap() !== window.__beforeKey);
    if (!changed) silentOnEmpty.push(key + ' (' + row + ')');
    await p.keyboard.press('Escape');
    await p.waitForTimeout(40);
  }
  assert.deepEqual(
    silentOnEmpty.map((x) => x.split(' ')[0]).sort(),
    PLAYER_ONLY.map(([k]) => k).sort(),
    'on an empty page the only silent keys are the player rows: ' + JSON.stringify(silentOnEmpty)
  );

  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => {
    document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    document.getElementById('loadBtn').click();
  });
  await stubYouTube(p);
  await p.waitForTimeout(1500);
  await installSnap();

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
