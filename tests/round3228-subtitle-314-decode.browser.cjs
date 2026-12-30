// Own subtitle file for YouTube videos (round-314 overlay): the loader read the
// file as UTF-8 only, so an older Windows (windows-1252) .srt came out with
// replacement characters while every other subtitle reader in the app already
// falls back to windows-1252. The same file must show clean text here too.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p }) => {
  // "Café naïve résumé" encoded as windows-1252 (é=E9, ï=EF).
  const srt = Buffer.concat([
    Buffer.from('1\r\n00:00:01,000 --> 00:00:03,000\r\nCaf', 'latin1'),
    Buffer.from([0xE9]),
    Buffer.from(' na', 'latin1'),
    Buffer.from([0xEF]),
    Buffer.from('ve r', 'latin1'),
    Buffer.from([0xE9]),
    Buffer.from('sum', 'latin1'),
    Buffer.from([0xE9]),
    Buffer.from('\r\n', 'latin1'),
  ]);
  await p.evaluate(() => {
    if (typeof window.__vpSubTick314 !== 'function') throw new Error('subtitle overlay missing');
    window.__vpSubTick314(0, 100, 'abcdefghijk'); // pretend this YouTube video is playing
  });
  await p.locator('#subFile314').setInputFiles({ name: 'subs.srt', mimeType: 'application/x-subrip', buffer: srt });
  await p.waitForTimeout(400);
  const line = await p.evaluate(() => {
    window.__vpSubTick314(1.5, 100, 'abcdefghijk');
    return document.getElementById('subOv314').textContent;
  });
  assert.equal(line, 'Café naïve résumé');
  console.log('PASS own subtitle file decodes windows-1252 like every other subtitle reader');
}).catch(e => { console.error(e); process.exitCode = 1; });
