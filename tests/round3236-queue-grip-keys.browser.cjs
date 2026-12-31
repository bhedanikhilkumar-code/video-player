// The queue's drag-to-reorder grip moves its row with ArrowUp/ArrowDown, but the
// handler let the key bubble to the document-level playback keys - which exempt a
// BUTTON only for Space and Enter - so one press moved the row AND changed the
// volume of a playing local file. The grip's arrows now stay on the grip.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, boot, pick }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'dQw4w9WgXcQ', title: 'First' }, { id: '9bZkp7q19f0', title: 'Second' }],
      favs: [], hist: [], later: [],
    }));
  });
  await boot();
  await pick(); // a local file is active, so the document keys act on it
  await p.waitForSelector('#queueList .q-grip');
  const before = await p.evaluate(() => ({
    vol: lpVideo.volume,
    order: Array.from(document.querySelectorAll('#queueList .q-grip')).map(g => g.getAttribute('aria-label')),
  }));
  await p.evaluate(() => document.querySelector('#queueList .q-grip').focus());
  await p.keyboard.press('ArrowDown');
  await p.waitForTimeout(300);
  const after = await p.evaluate(() => ({
    vol: lpVideo.volume,
    order: Array.from(document.querySelectorAll('#queueList .q-grip')).map(g => g.getAttribute('aria-label')),
  }));
  assert.notDeepEqual(after.order, before.order, 'ArrowDown moved the queue row');
  assert.equal(after.vol, before.vol, 'ArrowDown did not touch the volume');
  console.log('PASS queue grip arrows reorder without touching playback');
}).catch(e => { console.error(e); process.exitCode = 1; });
