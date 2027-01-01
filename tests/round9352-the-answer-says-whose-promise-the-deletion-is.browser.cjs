// Round 9352: the answer says which part of the download promise belongs to the server.
//
// "The download server only receives the link you ask it to fetch, and its files are deleted after 15 minutes" reads as
// something the app guarantees. The app cannot check it: the file lives on someone else's free server, and the app's own
// side of the bargain is only that it sends nothing but the link. The sentence now says whose promise the deletion is,
// and this test holds it to that - while also checking the part the app does control, that it keeps no downloaded file
// of its own.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const answer = await p.evaluate(() => document.getElementById('faq9a').textContent.replace(/\s+/g, ' ').trim());
  assert.match(answer, /download server only receives the link/i, 'the answer still says what is sent: ' + answer);
  assert.match(answer, /15 minutes/, 'and still names the fifteen minutes: ' + answer);
  assert.match(answer, /server's promise|server says|not something this app can check/i, 'but says whose promise it is: ' + answer);

  // The app's own side: no downloaded file is kept in its storage or caches.
  const kept = await p.evaluate(async () => {
    const ls = Object.keys(localStorage).filter((k) => /dl|download/i.test(k));
    const cs = 'caches' in window ? await caches.keys() : [];
    return { ls, cs };
  });
  assert.deepEqual(kept.cs, [], 'no downloaded file is cached by the app (' + kept.cs.join(', ') + ')');
  for (const k of kept.ls) {
    const v = await p.evaluate((k) => localStorage.getItem(k) || '', k);
    assert.ok(!/blob:|base64|\.mp4|\.mp3/i.test(v), k + ' holds no file, only its record');
  }

  console.log('Round 9352: the answer says the 15 minutes is the server\'s promise, and the app keeps no file of its own (' + (kept.ls.join(', ') || 'no download keys') + ')');
  process.exit(0);
});
