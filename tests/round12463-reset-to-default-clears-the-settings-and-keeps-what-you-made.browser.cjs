// Run with: node tests/round12463-reset-to-default-clears-the-settings-and-keeps-what-you-made.browser.cjs
//
// Round 12463 (lane 11, Settings). A pin, test-only. "Reset to default" carries one long promise in its own dialog: it covers
// volume, speed, loop, theme, language, queue modes, the sleep timer, saver choices, downloader choices, list sort orders, fade,
// focus and mini player choices - and keeps the queue, favourites, playlists, history and stats, "and so are the things you
// made and earned: your saved looks, picture presets, the names you gave videos, your badges and your best streaks."
//
// That last sentence is the hard half: three of those live inside the preferences blob the reset deletes wholesale, and the
// reset carries them across by hand (round 9453). This guard holds both halves at once - the settings go, the made things stay -
// because the day someone adds a sixth thing to that carry-across list, or drops one, is the day a person loses work they made
// while being told it was safe.
//
// The dialog itself is stubbed to "yes": what is under test is what the reset does, not the dialog.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({
      volume: 42, speed: 1.5, theme: 'dark', lang: 'hi', loop: true,
      customNames480: { dQw4w9WgXcQ: 'My Own Name' },
      looks301: [{ name: 'Night', theme: 'dark', accent: 'teal', accentCustom: '', palette534: '' }],
      badges: { first: true }, badgesSeed: true,
      bestStreak: { day: 9 }
    }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'qqqqqqqqqqq', title: 'Q' }], favs: [{ id: 'fffffffffff', title: 'F' }], later: [], hist: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Evening', items: [{ id: 'ppppppppppp', title: 'P' }] }]));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ days: { '2026-12-17': 600 } }));
    localStorage.setItem('vp-queue-modes.v1', JSON.stringify({ auto: false, shuffle: true }));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(900);

  await p.evaluate(() => { window.vpConfirm = async () => true; });
  await p.evaluate(() => document.getElementById('resetAllBtn').click());
  await p.waitForTimeout(2500);
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(800);

  const after = await p.evaluate(() => {
    const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    return {
      volume: prefs.volume, speed: prefs.speed, theme: prefs.theme, lang: prefs.lang, loop: prefs.loop,
      queueModes: localStorage.getItem('vp-queue-modes.v1'),
      names: prefs.customNames480 || null, looks: prefs.looks301 || null,
      badges: prefs.badges || null, badgesSeed: prefs.badgesSeed, bestStreak: prefs.bestStreak || null,
      library: localStorage.getItem('vp-library.v1'), playlists: localStorage.getItem('vp-playlists.v1'),
      stats: localStorage.getItem('vp-stats.v1')
    };
  });

  // The settings the dialog names go back to their defaults.
  assert.equal(after.volume, 80, 'volume is back to its default: ' + after.volume);
  assert.equal(after.speed, 1, 'speed is back to 1x: ' + after.speed);
  assert.equal(after.theme, 'auto', 'theme is back to auto: ' + after.theme);
  assert.equal(after.lang, 'en', 'language is back to English: ' + after.lang);
  assert.equal(after.loop, false, 'loop is off: ' + after.loop);
  assert.equal(after.queueModes, null, 'the queue modes are cleared: ' + after.queueModes);

  // And the things the person made and earned stay, including the three that live in the preferences blob.
  assert.deepEqual(after.names, { dQw4w9WgXcQ: 'My Own Name' }, 'the name given to a video is kept: ' + JSON.stringify(after.names));
  assert.ok(JSON.stringify(after.looks).indexOf('Night') >= 0, 'the saved look is kept: ' + JSON.stringify(after.looks));
  assert.deepEqual(after.badges, { first: true }, 'the badges are kept: ' + JSON.stringify(after.badges));
  assert.equal(after.badgesSeed, true, 'and the flag that stops them being re-checked travels with them');
  assert.deepEqual(after.bestStreak, { day: 9 }, 'the best streak is kept: ' + JSON.stringify(after.bestStreak));

  // The five lists the dialog says are kept.
  assert.ok(/"qqqqqqqqqqq"/.test(after.library || ''), 'the queue is kept: ' + after.library);
  assert.ok(/"fffffffffff"/.test(after.library || ''), 'favourites are kept');
  assert.ok(/Evening/.test(after.playlists || ''), 'playlists are kept: ' + after.playlists);
  assert.ok(/2026-12-17/.test(after.stats || ''), 'the stats are kept: ' + after.stats);

  assert.deepEqual(errors, []);
  console.log('round12463: Reset to default clears the settings it names and keeps the things the person made');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
