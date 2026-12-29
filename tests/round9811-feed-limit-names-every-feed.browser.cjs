// Round 9811 (worker 11): the Feed limit chip described a narrower job than it does.
//
// The chip sits in a row with five feeds - Watch later, Favourites, Playlist, Channel and Search - and its own
// description (the aria-label a screen reader reads, and the sentence the row's help carries) said:
//   "Stops the Watch later and Favourites feeds after this many videos in a row. Picking a video yourself starts
//    the count again."
// The limit is not two feeds. qFeedPeek() checks the limit before it asks qNext272() for a pick, and qNext272 walks
// the Favourites, playlist, channel and search feeds - so a limit of 3 stops whichever of the five feeds is on. The
// playlist, channel and search feed blocks say so themselves ("the shared Feed limit counts it").
//
// So the guard reads the promise off the page and holds it against the row the page shows: the description has to
// cover every feed in its own row, either by naming it or by saying every feed. On the base this reads 2 of 5 and
// fails naming Playlist, Channel and Search.
//
// Mutation check: put the two-feed sentence back and the first assertion goes red on those three names.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();

  // The feeds the row actually offers, read from the row itself rather than typed here, so the guard cannot pass
  // against a row that has shrunk. Each chip's own text is "<Feed name> feed: on|off".
  const row = await p.evaluate(() => {
    const ids = ['qFeedBtn', 'qFavFeedBtn272', 'qPlFeedBtn311', 'qChanFeedBtn320', 'qSearchFeedBtn471'];
    return ids.map((id) => {
      const b = document.getElementById(id);
      const text = b ? b.textContent.trim() : '';
      return { id, text, name: text.replace(/\s*feed\s*:\s*(on|off)$/i, '').replace(/\s*feed$/i, '').trim() };
    });
  });
  assert.equal(row.length, 5, 'the feed row offers five feeds: ' + JSON.stringify(row));
  for (const f of row) assert.ok(f.text && f.name, 'a feed chip in the row names its feed: ' + JSON.stringify(f));

  // The promise, read where a person (or their screen reader) reads it.
  const promise = await p.evaluate(() => {
    const b = document.getElementById('qFeedLimitBtn272');
    return { label: b.getAttribute('aria-label') || '', text: b.textContent.trim() };
  });
  assert.ok(promise.label, 'the feed limit chip carries a description');

  const universal = /\bevery feed\b|\ball feeds\b|\ball the feeds\b/i.test(promise.label);
  const named = row.filter((f) => promise.label.toLowerCase().includes(f.name.toLowerCase())).map((f) => f.name);
  const missing = row.filter((f) => !promise.label.toLowerCase().includes(f.name.toLowerCase())).map((f) => f.name);
  console.log('MEASURED description names ' + named.length + ' of ' + row.length + ' feeds'
    + (universal ? ' and says every feed' : '') + '; not named: ' + JSON.stringify(missing));

  assert.ok(universal || missing.length === 0,
    'the description covers every feed the row offers - it stops all five, not two. It does not name: '
    + missing.join(', ') + ' :: ' + promise.label);

  // And the count sentence it also promises is still there: the limit is a run of videos, reset by a pick of your own.
  assert.match(promise.label, /Picking a video yourself starts the count again\./,
    'the description still says a pick of your own starts the count again: ' + promise.label);

  assert.deepEqual(errors, []);
  console.log('PASS the feed limit describes the feeds it actually stops');
}).catch((e) => { console.error(e); process.exitCode = 1; });
