// Round 9362: "The downloader works for many other sites" now says whose side that is.
//
// The app cannot know which sites the free server can reach: it sends a link and the server answers. The answer named
// four sites and left a person to read a failed one as the app's fault, so it now says the reach is the server's side.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const answer = await p.evaluate(() => document.getElementById('faq2a').textContent.replace(/\s+/g, ' ').trim());
  assert.match(answer, /does not allow downloading/i, 'the answer still says YouTube cannot be downloaded: ' + answer);
  assert.match(answer, /TikTok, TED, SoundCloud and Streamable/, 'and still names the example sites: ' + answer);
  assert.match(answer, /free server's side/, 'and says the reach is the free server\'s side: ' + answer);
  assert.match(answer, /server's limit, not something this app can fix/, 'rather than promising the app can fix it: ' + answer);

  console.log('Round 9362: the downloader answer says the reach is the server\'s side - "' + answer.slice(-150) + '"');
  process.exit(0);
});
