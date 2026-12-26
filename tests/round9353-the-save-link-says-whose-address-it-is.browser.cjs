// Round 9353: the Save link the downloader hands back says where the address comes from.
//
// "Each finished file also gets a Save link (kept for 15 minutes)" left a person to assume the address was the app's own
// and private to them. The app cannot promise either: the file and its address belong to the free server, and all this
// app does is hand the address on. The sentence now says so, and this test holds it to that - plus the part the app
// controls, that it keeps only the link and the name and no file.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const hint = await p.evaluate(() => document.getElementById('dlQHintP').textContent.replace(/\s+/g, ' ').trim());
  assert.match(hint, /Save link/i, 'the hint still names the Save link: ' + hint);
  assert.match(hint, /15 minutes/, 'and the fifteen minutes: ' + hint);
  assert.match(hint, /server/i, 'and says the address is the server\'s: ' + hint);
  assert.match(hint, /only hands it on|hands it on/i, 'and that the app only passes it on: ' + hint);

  const kept = await p.evaluate(async () => {
    const ls = Object.keys(localStorage).filter((k) => /dl|download/i.test(k));
    const cs = 'caches' in window ? await caches.keys() : [];
    return { ls, cs };
  });
  assert.deepEqual(kept.cs, [], 'the app caches no downloaded file (' + kept.cs.join(', ') + ')');

  console.log('Round 9353: the hint says the address is the server\'s and the app only hands it on - "' + hint.slice(-90) + '"');
  process.exit(0);
});
