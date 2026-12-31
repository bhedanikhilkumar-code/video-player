// Round 12746 (core lane): the Remembered videos card lists a video the app remembers a speed for, and forgets it.
//
// The card says "Every video the app remembers something for - its speed, volume, rotation, picture look, A-B loop, intro
// or outro skips - in one list. Play one again, or forget it here." The "Remember this speed" chip keeps its own per-video
// store, vp-speedmem.v1. Measured on the tip with that store holding one video and nothing else on the device: the video
// opened at 1.75x and the chip read "Remember this speed: on", while the card held 0 rows, said "Nothing remembered yet"
// and hid "Forget everything" - so no control anywhere forgot that memory.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

const fake = require('./fake-player-iframe.cjs');
const ID = 'dQw4w9WgXcQ';

require('./round538-harness.cjs')(async ({ p }) => {
  await p.waitForTimeout(1200);
  await fake.install(p);
  // The chip's own store, and nothing else that remembers this video.
  await p.evaluate((id) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-speedmem.v1', JSON.stringify({ [id]: 1.75 }));
  }, ID);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2200);

  const loadVideo = async () => {
    await p.evaluate((id) => {
      const inp = document.querySelector('#url, #linkInput, input[type="url"]');
      inp.value = 'https://www.youtube.com/watch?v=' + id;
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    }, ID);
    await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
    await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => /youtube/.test(f.src)), null, { timeout: 30000 });
    await fake.waitForCommand(p, 'setVolume', 15000);
    await p.waitForTimeout(2500);
  };
  const cardState = () => p.evaluate((id) => {
    let store = null;
    try { store = JSON.parse(localStorage.getItem('vp-speedmem.v1') || 'null'); } catch (e) { store = 'unreadable'; }
    return {
      rows: [...document.querySelectorAll('#vmemList280 .lib-item')].map((li) => li.textContent.replace(/\s+/g, ' ').trim()),
      emptyShown: !document.getElementById('vmemEmpty280').hidden,
      clearHidden: document.getElementById('vmemClear280').hidden,
      chip: (document.getElementById('speedMemBtn278') || {}).textContent || '',
      store: store,
    };
  }, ID);

  await loadVideo();
  const applied = (await fake.commands(p)).filter((c) => c.func === 'setPlaybackRate');
  assert.ok(applied.some((c) => Number(c.args[0]) === 1.75),
    'the video opens at the speed its memory holds: ' + JSON.stringify(applied));

  const before = await cardState();
  assert.equal(before.rows.length, 1,
    'the list holds the video the app remembers a speed for (rows: ' + JSON.stringify(before.rows)
    + ', "nothing remembered yet" shown: ' + before.emptyShown + ')');
  assert.ok(/speed/i.test(before.rows[0]), 'the row says what is remembered for it: ' + JSON.stringify(before.rows[0]));
  assert.equal(before.clearHidden, false, 'Forget everything is offered once the card has a row');

  await p.evaluate(() => { const b = document.getElementById('vmemClear280'); if (b && !b.hidden) b.click(); });
  await p.waitForTimeout(900);
  const after = await cardState();
  assert.ok(after.store === null || after.store[ID] === undefined,
    'the speed memory is gone from its store: ' + JSON.stringify(after.store));
  assert.ok(/off$/.test(after.chip.trim()), 'the chip says the memory is off: ' + JSON.stringify(after.chip));
  assert.equal(after.rows.length, 0, 'and the card is empty again: ' + JSON.stringify(after.rows));

  // A reload must not bring it back: the store is what a later page reads.
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2200);
  await loadVideo();
  const later = await cardState();
  assert.ok(later.store === null || later.store[ID] === undefined,
    'the forgotten speed does not come back after a reload: ' + JSON.stringify(later.store));
  assert.ok(/off$/.test(later.chip.trim()), 'and the chip still reads off: ' + JSON.stringify(later.chip));

  console.log('PASS the Remembered videos card lists the speed memory and Forget everything takes it');
}).catch((e) => { console.error(e); process.exitCode = 1; });
