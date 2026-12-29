// Round w27 (lane w27, library search): every operator the tips line names, measured against a library whose answers are known.
//
// The tips line under the box reads: Search tips: "exact phrase", -word to leave out, is:fav, is:later, is:queued, is:new,
// is:played, is:short, is:long, has:note, has:moment, is:rated, is:snoozed, is:pinned, has:reason, has:loop, has:lyrics,
// has:photo, has:voice, has:timed, is:archived, channel:name, tag:name, has:tag, is:finished, is:unfinished.
//
// Every one of them was measured true on this tree first (2026-12-25, lane w27), with one library that carries one of each
// thing a tip names, and the stores written in the shape the app itself writes them:
//
//   Alpha    favourites  long (900s)  played 3  note  tag exam  rating 5  channel "BBC Earth"
//   Bravo    favourites  short (60s)  never played  tag music
//   Charlie  Watch later snoozed, pinned
//   Delta    queue       short (60s)  pinned
//   Echo     history     finished
//   Foxtrot  history     unfinished (45s in)  long (600s)
//   Golf     Watch later has a reason, long (1200s)
//   Hotel    archived shelf
//   Moment / Loop / Lyric / Photo / Voice / Timed   one favourites row each, carrying only that one thing
//
// Nothing here changes the page. Each operator must show exactly the rows named below - by the video each row carries,
// not by the chips drawn beside its title - and a tip that matches nothing must say so.
// The guard is proved able to fail: with is:short's minute rule moved from <= 60 to < 60 the "is:short" case goes red on
// the two 60-second rows and nothing else.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const now = Date.now(), DAY = 864e5;
  const ID = {
    alpha: 'aaaaaaaaaaa', bravo: 'bbbbbbbbbbb', charlie: 'ccccccccccc', delta: 'ddddddddddd', echo: 'eeeeeeeeeee',
    foxtrot: 'fffffffffff', golf: 'ggggggggggg', hotel: 'hhhhhhhhhhh', moment: 'iiiiiiiiiii', loop: 'jjjjjjjjjjj',
    lyric: 'kkkkkkkkkkk', photo: 'lllllllllll', voice: 'mmmmmmmmmmm', timed: 'nnnnnnnnnnn'
  };
  const v = (k, title, dur, extra) => Object.assign({ id: ID[k], title, dur, ts: now - 1000 }, extra || {});
  const lib = {
    queue: [v('delta', 'Video Delta', 60, { pin: true })],
    favs: [v('alpha', 'Video Alpha', 900), v('bravo', 'Video Bravo', 60),
      v('moment', 'Video Moment', 300), v('loop', 'Video Loop', 300), v('lyric', 'Video Lyric', 300),
      v('photo', 'Video Photo', 300), v('voice', 'Video Voice', 300), v('timed', 'Video Timed', 300)],
    later: [v('charlie', 'Video Charlie', 300, { pin: true, snoozeUntil: now + 2 * DAY }), v('golf', 'Video Golf', 1200, { why: 'because I said so' })],
    hist: [v('echo', 'Video Echo', 300, { done: true, t: 300 }), v('foxtrot', 'Video Foxtrot', 600, { t: 45 })]
  };
  const stores = {
    'vp-notes.v1': { [ID.alpha]: 'exam prep notes' },
    'vp-tags.v1': { [ID.alpha]: ['exam'], [ID.bravo]: ['music'] },
    'vp-chanmap.v1': { [ID.alpha]: 'BBC Earth' },
    'vp-rate.v1': { [ID.alpha]: 5 },
    'vp-stats.v1': { videos: { [ID.alpha]: { plays: 3, secs: 600 }, [ID.echo]: { plays: 1, secs: 300 }, [ID.foxtrot]: { plays: 1, secs: 60 }, [ID.charlie]: { plays: 2, secs: 300 } }, plays: 7, total: 1260, days: {}, hours: {} },
    'vp-archive388.v1': [v('hotel', 'Video Hotel', 200)],
    'vp-marks.v1': { [ID.moment]: [{ t: 30, label: 'intro' }] },
    'vp-practice-loops.v1': { [ID.loop]: [{ name: 'Chorus', a: 10, b: 20 }] },
    'vp-lyrics.v1': { [ID.lyric]: 'la la la words' },
    'vp-vphotos.v1': { [ID.photo]: { d: 'data:image/png;base64,iVBORw0KGgo=' } },
    'vp-vnotes.v1': { [ID.voice]: { d: 'data:audio/webm;base64,GkXf' } },
    'vp-tnotes306.v1': { [ID.timed]: [{ t: 12, x: 'look here' }] }
  };
  await p.evaluate(([lib, stores]) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    Object.keys(stores).forEach((k) => localStorage.setItem(k, JSON.stringify(stores[k])));
  }, [lib, stores]);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1000);
  await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
  await p.waitForTimeout(300);

  // What the screen shows: the videos whose rows a person can see, in every list. Each row carries data-vid, so the
  // assertion names the video a row stands for and not the chips drawn beside its title.
  const screen = () => p.evaluate(() => {
    const vis = (li) => li.getClientRects().length > 0 && li.offsetParent !== null;
    const rows = (sel) => Array.from(document.querySelectorAll(sel + ' .lib-item')).filter(vis).map((li) => li.dataset.vid || '?');
    return {
      msg: ((document.querySelector('#libSearchMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
      rows: [].concat(rows('#queueList'), rows('#laterList'), rows('#favList'), rows('#histList'), rows('#archList388')).sort()
    };
  });
  const type = async (q) => {
    await p.evaluate((q) => { const b = document.querySelector('#libSearch'); b.value = q; b.dispatchEvent(new Event('input', { bubbles: true })); }, q);
    await p.waitForTimeout(900);
    return screen();
  };

  const cases = [
    ['is:fav', [ID.alpha, ID.bravo, ID.lyric, ID.loop, ID.moment, ID.photo, ID.timed, ID.voice]],
    ['is:later', [ID.charlie, ID.golf]],
    ['is:queued', [ID.delta]],
    ['is:new', [ID.bravo, ID.delta, ID.golf, ID.hotel, ID.lyric, ID.loop, ID.moment, ID.photo, ID.timed, ID.voice]],
    ['is:played', [ID.alpha, ID.charlie, ID.echo, ID.foxtrot]],
    ['is:short', [ID.bravo, ID.delta]],
    ['is:long', [ID.alpha, ID.foxtrot, ID.golf]],
    ['has:note', [ID.alpha]],
    ['has:moment', [ID.moment]],
    ['is:rated', [ID.alpha]],
    ['is:snoozed', [ID.charlie]],
    ['is:pinned', [ID.charlie, ID.delta]],
    ['has:reason', [ID.golf]],
    ['has:loop', [ID.loop]],
    ['has:lyrics', [ID.lyric]],
    ['has:photo', [ID.photo]],
    ['has:voice', [ID.voice]],
    ['has:timed', [ID.timed]],
    ['is:archived', [ID.hotel]],
    ['channel:bbc', [ID.alpha]],
    ['tag:exam', [ID.alpha]],
    ['has:tag', [ID.alpha, ID.bravo]],
    ['is:finished', [ID.echo]],
    ['is:unfinished', [ID.foxtrot]],
    ['"video alpha"', [ID.alpha]],
    ['"alpha video"', []],
    ['video -alpha', [ID.bravo, ID.charlie, ID.delta, ID.echo, ID.foxtrot, ID.golf, ID.hotel, ID.lyric, ID.loop, ID.moment, ID.photo, ID.timed, ID.voice]],
    ['-is:fav video', [ID.charlie, ID.delta, ID.echo, ID.foxtrot, ID.golf, ID.hotel]]
  ];

  for (const [q, want] of cases) {
    const got = await type(q);
    assert.deepEqual(got.rows, want.slice().sort(), 'the tip ' + JSON.stringify(q) + ' does what it says: ' + JSON.stringify(got));
    if (!want.length) assert.match(got.msg, /Nothing matches/, 'and a tip that matches nothing says so: ' + JSON.stringify(got.msg));
    console.log(q + ' -> ' + got.rows.length + ' row(s) · ' + got.msg);
  }
  // A plain word is still a plain word: the tips do not turn a bare word into a tag or a channel.
  const plain = await type('exam');
  assert.deepEqual(plain.rows, [], 'a bare word does not match a tag: ' + JSON.stringify(plain));
});
