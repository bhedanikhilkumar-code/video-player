// Round 9340: the "What is sent anywhere?" answer names the third parties the app actually talks to.
//
// The answer a person reads before deciding whether to trust the app said: "Your queue, favourites and settings never
// leave your device. The download server only receives the link you ask it to fetch, and its files are deleted after 15
// minutes. This app shows no ads of its own and has no trackers." A person reading that would not expect their video
// ID to go anywhere but YouTube.
//
// It does. Opening a link fetches the video's title from YouTube's oEmbed endpoint and its chapters from the free
// SponsorBlock community database (sponsor.ajay.app) - watched here on the wire, not inferred from the code. The answer
// now names both, and this test checks the words against the requests.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const hosts = new Set();
  p.on('request', (r) => { try { hosts.add(new URL(r.url()).host); } catch (e) {} });
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => {
    const li = document.getElementById('linkInput');
    li.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    document.getElementById('loadBtn').click();
  });
  await p.waitForTimeout(2500);

  const answer = await p.evaluate(() => document.getElementById('faq9a').textContent.replace(/\s+/g, ' ').trim());

  // The claim has to match what leaves the device.
  const sponsor = [...hosts].some((h) => /sponsor\.ajay\.app/.test(h));
  assert.equal(sponsor, true, 'a third-party SponsorBlock request really goes out (' + [...hosts].join(', ') + ')');
  assert.match(answer, /SponsorBlock/, 'so the answer names SponsorBlock: ' + answer);
  assert.match(answer, /YouTube/, 'and YouTube, which gets the link for the title and the picture: ' + answer);
  assert.match(answer, /never leave your device/, 'and still says the queue, favourites and settings stay put: ' + answer);
  assert.match(answer, /15 minutes/, 'and still says how long the download server keeps a file: ' + answer);

  console.log('Round 9340: the answer names SponsorBlock and YouTube, and the run really asked ' + [...hosts].filter((h) => /sponsor|youtube/.test(h)).join(', '));
  process.exit(0);
});
