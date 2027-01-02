// Round 12990 (w19): forgetting a remembered video with the keyboard keeps focus in the card - the next row's Remove, or
// the card's empty line.
//
// The Remembered videos card lists every video the app remembers something for, with an open-video button and a Remove
// chip on each row. Remove repainted the list and left no focus home, so a keyboard user landed on the page body: on the
// next row's open-video button at best (a different control from the one pressed) and on the body when it was the last row.
// Driven through the fake player, because that card lives in the player section and is only on screen with a video loaded.
const assert = require('node:assert');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));
(async () => {
  await harness(async ({ p }) => {
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'dQw4w9WgXcQ', title: 'One' }], favs: [], later: [], hist: [] }));
      localStorage.setItem('vp-vmem.v1', JSON.stringify({ dQw4w9WgXcQ: { speed: 1.25 }, 'aqz-KE-bpKQ': { vol: 0.5 } }));
      localStorage.setItem('vp-vmem.v1.o', JSON.stringify(['dQw4w9WgXcQ', 'aqz-KE-bpKQ']));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1400);
    await fake.install(p);
    await p.evaluate(() => {
      const inp = document.querySelector('#url, #linkInput, input[type="url"]');
      inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
    await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => /youtube/.test(f.src)), null, { timeout: 30000 });
    await p.waitForTimeout(800);
    const read = () => p.evaluate(() => {
      const a = document.activeElement;
      return { rows: document.querySelectorAll('#vmemList280 .lib-item').length, tag: a ? a.tagName : 'none', id: a ? a.id : '', cls: a ? a.className : '', label: a ? (a.getAttribute('aria-label') || a.textContent || '').slice(0, 30) : '' };
    });
    const pressRemove = async () => {
      await p.focus('#vmemList280 .lib-item button[aria-label^="Remove"]');
      await p.keyboard.press('Enter');
      await p.waitForTimeout(700);
    };
    const visible = await p.evaluate(() => { const c = document.querySelector('#vmemList280 .lib-item button[aria-label^="Remove"]'); return !!(c && c.offsetParent); });
    assert.ok(visible, 'the card is on screen with a video loaded, so the chip can take a real keyboard focus');

    await pressRemove();
    const first = await read();
    assert.equal(first.rows, 1, 'one remembered video is left: ' + JSON.stringify(first));
    assert.match(first.label, /Remove/, 'focus lands on the Remove chip of the row that took its place, not on the open-video button or the body: ' + JSON.stringify(first));

    await pressRemove();
    const last = await read();
    assert.equal(last.rows, 0, 'the card is empty: ' + JSON.stringify(last));
    assert.ok(!/BODY/.test(last.tag), 'with no row left, focus stays in the card rather than on the body: ' + JSON.stringify(last));
    assert.equal(last.id, 'vmemEmpty280', 'and lands on the card\'s own empty line: ' + JSON.stringify(last));
    console.log('PASS forgetting a remembered video keeps focus in the card');
  });
})().catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
