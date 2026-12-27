// Round 9408: the downloader refuses a YouTube link and a broken link by name, and clears the refusal on the next try.
//
// Guard, not a fix: the app already does all of this (checked by driving it), and none of it had a test. The sentences are
// what a person acts on - a refusal that says nothing, or an error that stays on screen while a new attempt runs, would
// send them looking for the wrong problem. No request leaves the machine: a YouTube link is refused before any fetch, and
// the one good-looking link is left in its "waking the free server" state, which the test does not wait on.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const read = () => p.evaluate(() => ({
    err: (document.getElementById('dlError') || {}).textContent.trim(),
    errHidden: (document.getElementById('dlError') || {}).hidden,
    status: (document.getElementById('dlStatus') || {}).textContent.trim(),
  }));
  const tryLink = async (url) => {
    await p.evaluate((u) => { document.getElementById('dlUrl').value = u; document.getElementById('dlInfoBtn').click(); }, url);
    await p.waitForTimeout(900);
    return read();
  };

  for (const url of ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://youtu.be/dQw4w9WgXcQ']) {
    const r = await tryLink(url);
    assert.equal(r.errHidden, false, 'a YouTube link is refused out loud (' + url + ')');
    assert.match(r.err, /YouTube links can't be downloaded here\. Play them in the player above\./, 'and the refusal names the reason and the way forward: ' + r.err);
  }

  const bad = await tryLink('not a link');
  assert.match(bad.err, /That link doesn't look right\. Enter the full https:\/\/ link\./, 'a broken link is refused in its own words: ' + bad.err);

  // The refusal is about that attempt: the next one clears it rather than leaving two messages disagreeing.
  const next = await tryLink('https://vimeo.com/123456789');
  assert.equal(next.errHidden, true, 'a new attempt clears the old refusal (' + JSON.stringify(next.err) + ')');
  assert.doesNotMatch(next.status, /can't be downloaded - play them in the player above/, 'and the line under it moves on to what is happening now: ' + next.status.slice(0, 80));

  console.log('Round 9408: YouTube refused twice, broken link refused, refusal cleared on the next attempt (' + next.status.slice(0, 60) + ')');
  process.exit(0);
});
