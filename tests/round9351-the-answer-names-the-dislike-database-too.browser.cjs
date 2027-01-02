// Round 9351: the "What is sent anywhere?" answer names every third party the app can send a video ID to.
//
// Round 9340 named YouTube and SponsorBlock. There is one more, and it is opt-in: turning on "Show likes, dislikes and
// views" makes the app ask returnyoutubedislikeapi.com for that video's counts. Off by default, so it does not show up
// in a default session - but a person reading an answer that lists what leaves the device should find it there.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const hosts = new Set();
  p.on('request', (r) => { try { hosts.add(new URL(r.url()).host); } catch (e) {} });
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const box = await p.evaluate(() => {
    const c = document.getElementById('rydChk289');
    if (!c) return 'missing';
    c.checked = true;
    c.dispatchEvent(new Event('change', { bubbles: true }));
    return 'enabled';
  });
  assert.equal(box, 'enabled', 'the like-counts setting exists and can be turned on');
  await p.evaluate(() => {
    const li = document.getElementById('linkInput');
    li.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    document.getElementById('loadBtn').click();
  });
  await p.waitForTimeout(3000);

  const dislike = [...hosts].some((h) => /returnyoutubedislikeapi\.com/.test(h));
  assert.equal(dislike, true, 'with the setting on, a request really goes to the dislike database (' + [...hosts].join(', ') + ')');
  const answer = await p.evaluate(() => document.getElementById('faq9a').textContent.replace(/\s+/g, ' ').trim());
  assert.match(answer, /SponsorBlock/, 'the answer still names SponsorBlock: ' + answer);
  assert.match(answer, /Return YouTube Dislike|dislike database/i, 'and names the dislike database too: ' + answer);

  console.log('Round 9351: with like counts on the run asked ' + [...hosts].filter((h) => /returnyoutubedislike|sponsor/.test(h)).join(', ') + ', and the answer names both');
  process.exit(0);
});
