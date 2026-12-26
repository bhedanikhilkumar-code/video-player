/* Round 10511 (w2): the playlist failure says what the server said.

   The downloader answers a playlist it cannot read with {"error":{"code":"extract_failed","message":"Could not read that
   playlist. Try again later."}} - measured against the live server on 2026-12-17. The card maps only "site_blocked" and
   sends every other code to "Could not read that playlist. Check the link is a public playlist.", so a transient failure
   on the server's side is reported to a person as a problem with their link, and they go looking at playlist privacy
   settings for something that will work again in a minute.

   This guard stubs the playlist endpoint with the server's own body for that code and reads the line the card paints. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.route('**/playlist?id=*', (route) => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ error: { code: 'extract_failed', message: 'Could not read that playlist. Try again later.' } }),
  }));
  await p.locator('#linkInput').fill('https://www.youtube.com/playlist?list=PLw2probe12345');
  await p.locator('#plBtn').click();
  await p.waitForFunction(() => {
    const s = (document.getElementById('plStatus') || {}).textContent || '';
    return s.trim() && !/Reading the playlist/.test(s);
  }, null, { timeout: 20000 });
  const said = (await p.locator('#plStatus').textContent()).trim();
  assert.doesNotMatch(said, /Check the link is a public playlist/, 'a failure the server calls transient is not blamed on the link: ' + said);
  assert.match(said, /could not read that playlist/i, 'and the line says what happened: ' + said);
  assert.match(said, /again later/i, 'and what to do about it: ' + said);
  assert.deepEqual(errors, []);
  console.log('PASS an unreadable playlist reads: "' + said + '"');
});
