// Run: node tests/round9456-all-three-m3u-exports-follow-the-search.test.cjs
// Round 9456: the browser test beside this one drives the Watch later .m3u. Favourites and History carry the
// same pair of buttons, and the same rule has to hold there - a later round that adds a fourth .m3u export
// without the search, or drops one of these, takes this red.
const assert = require('node:assert/strict');
const lines = require('./page-source.cjs')().split('\n');
const at = (needle) => lines.map((l, i) => (l.indexOf(needle) >= 0 ? i : -1)).filter((i) => i >= 0);

[['favView()', 'favList', 'video-player-favourites.m3u'], ['laterView()', 'laterList', 'video-player-watch-later.m3u'], ['histView()', 'histList', 'video-player-recently-watched.m3u']].forEach(([view, ul, file]) => {
  const call = lines.filter((l) => l.indexOf('saveM3u330(') >= 0 && l.indexOf(file) >= 0);
  assert.equal(call.length, 1, 'the .m3u export for ' + view + ' is in the source (' + call.length + ')');
  assert.ok(call[0].indexOf('libSearchNarrow5638(' + view + ', ' + ul + ')') >= 0,
    'and it saves the rows the search leaves on screen (' + call[0].slice(0, 120) + ')');
  assert.ok(/, lib\.(favs|later|hist)\.length\);/.test(call[0]),
    'and it passes the list total, so the toast can name the count (' + call[0].slice(-90) + ')');
});
