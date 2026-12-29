// Run: node tests/round8206-shelf-use-link-says-when-there-is-none.browser.cjs
// Round 8206: "Use the link above" copies the player's link into the saved-link form. With nothing in the player it
// copied nothing and said nothing - an offered control that silently did nothing. It now says why it cannot.
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const assert = require('node:assert/strict');
  await boot();
  const msg = () => p.evaluate(() => (document.getElementById('mediaShelfMsg346') || {}).textContent || '');
  const urlField = () => p.evaluate(() => (document.getElementById('mediaShelfUrl346') || {}).value);
  await p.evaluate(() => { document.getElementById('mediaShelf346').open = true; });
  await p.waitForTimeout(200);
  // 1) nothing in the player: the button says so instead of doing nothing
  await p.evaluate(() => { document.getElementById('lpLinkIn303').value = ''; document.getElementById('mediaShelfUse346').click(); });
  await p.waitForTimeout(250);
  assert.equal(await urlField(), '', 'nothing was copied');
  assert.match(await msg(), /Paste a direct media link in the player first/, 'the card says why: ' + JSON.stringify(await msg()));
  // 2) a link that is not a direct media link (a YouTube page) gets the same answer rather than being copied in
  await p.evaluate(() => { document.getElementById('lpLinkIn303').value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'; document.getElementById('mediaShelfUse346').click(); });
  await p.waitForTimeout(250);
  assert.equal(await urlField(), '', 'a YouTube page is not copied into a direct-link field');
  assert.match(await msg(), /Paste a direct media link in the player first/, 'and the same sentence explains it: ' + JSON.stringify(await msg()));
  // 3) a real direct link is copied as before, with no complaint
  await p.evaluate(() => { document.getElementById('lpLinkIn303').value = 'https://a.example/x.mp3'; document.getElementById('mediaShelfUse346').click(); });
  await p.waitForTimeout(250);
  assert.equal(await urlField(), 'https://a.example/x.mp3', 'the direct link is copied');
  assert.doesNotMatch(await msg(), /Paste a direct media link in the player first/, 'a successful copy carries no complaint: ' + JSON.stringify(await msg()));
  assert.deepEqual(errors, []);
  console.log('PASS Use the link above says when there is no direct link to use');
}).catch(e => { console.error(e); process.exitCode = 1; });
