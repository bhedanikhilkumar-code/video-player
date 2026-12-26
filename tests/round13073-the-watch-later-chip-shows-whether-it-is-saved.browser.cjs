// Round NNNNN (w11): the mini player's Watch later chip shows whether the playing video is already in Watch later.
//
// Measured on the base at 1280x900 with a YouTube video open and the player docked (scrollY 1600, the gesture pad out of
// view so the dock is painted): the video was saved to Watch later from the card's own chip, the card read "🕒 In watch
// later", and the dock's chip still read "🕒" with aria-label "Save the playing video to Watch later" and no aria-pressed.
// Tapping it then took the video OUT of Watch later - the card went back to "🕒 Watch later" - so the chip promised a save
// and did the opposite. The favourites chip beside it in the same row reads ★ and says "Remove the playing video from
// favourites", so the dock disagreed with the card and with itself.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

const SAVED = '🕒 In watch later';
const UNSAVED = '🕒 Watch later';

test(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForTimeout(2200);
  await p.keyboard.press('Escape');            // the tour is a modal and opens on a delay after boot
  await p.waitForTimeout(500);

  // A YouTube video, because Watch later is a YouTube-id list and the local-file path has no id to save.
  await p.evaluate(() => {
    document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    document.getElementById('loadBtn').click();
  });
  await p.waitForTimeout(2500);

  // Dock the player: the mini player floats once the card is scrolled out of view. Round 10037 has the dock yield to the
  // gesture pad, so the scroll stops where the pad is off screen and the dock is actually painted - a chip measured at
  // visibility:hidden is not a person being told the wrong thing.
  const dock = async () => {
    for (const y of [1600, 1800, 1400, 2000]) {
      await p.evaluate((v) => window.scrollTo(0, v), y);
      await p.waitForTimeout(700);
      const ok = await p.evaluate(() => {
        const d = document.getElementById('playerDock'), m = document.getElementById('miniLater');
        return !!(d && d.classList.contains('is-mini') && getComputedStyle(d).visibility === 'visible' &&
          getComputedStyle(m).visibility === 'visible' && m.getBoundingClientRect().width > 0);
      });
      if (ok) return true;
    }
    return false;
  };
  assert.equal(await dock(), true, 'the mini player is on screen with its Watch later chip painted');
  // The dock flies in (r34MiniIn, .35 s), so a rect read during it is the animation's size, not the dock's: the first
  // reading of this guard came back 481 tall with a 42 px chip, and settled at 504 with 44. Wait for it to hold still.
  const settled = async () => {
    let last = -1;
    for (let i = 0; i < 8; i++) {
      const h = await p.evaluate(() => Math.round(document.getElementById('playerDock').getBoundingClientRect().height));
      if (h === last) return h;
      last = h;
      await p.waitForTimeout(250);
    }
    return last;
  };
  await settled();

  const read = () => p.evaluate(() => {
    const m = document.getElementById('miniLater'), b = document.getElementById('laterBtn');
    const mr = m.getBoundingClientRect(), dr = document.getElementById('playerDock').getBoundingClientRect();
    const tools = document.getElementById('miniTools');
    return {
      card: (b.textContent || '').trim(),
      chip: (m.textContent || '').trim(),
      label: m.getAttribute('aria-label') || '',
      pressed: m.getAttribute('aria-pressed'),
      active: m.classList.contains('active'),
      insideDock: mr.left >= dr.left - 1 && mr.right <= dr.right + 1 && mr.top >= dr.top - 1 && mr.bottom <= dr.bottom + 1,
      rowOverflows: tools.scrollWidth > tools.clientWidth + 1,
      toolsH: Math.round(tools.getBoundingClientRect().height),
      rowCount: new Set(Array.from(tools.children).filter((c) => c.getBoundingClientRect().width > 0)
        .map((c) => Math.round(c.getBoundingClientRect().y))).size,
      chipH: Math.round(mr.height),
      dockH: Math.round(dr.height)
    };
  });

  const start = await read();
  assert.equal(start.card, UNSAVED, 'the card starts with the video not in Watch later');
  assert.equal(start.chip, UNSAVED, 'the dock chip reads the state it is in, not a save');
  assert.equal(start.pressed, 'false', 'the dock chip says it is not pressed');
  assert.match(start.label, /Save the playing video to Watch later/,
    'the dock chip says the tap saves, because it does');

  // Save it from the card's own chip - the other surface for the same fact - and read the dock without touching it.
  await p.click('#laterBtn');
  await p.waitForTimeout(900);
  const saved = await read();
  assert.equal(saved.card, SAVED, 'the card chip now reads In watch later');
  assert.equal(saved.chip, SAVED, 'the dock chip follows the card: it reads In watch later too');
  assert.equal(saved.pressed, 'true', 'the dock chip says it is pressed');
  assert.equal(saved.active, true, 'the dock chip carries the same active mark as the card chip');
  assert.match(saved.label, /Remove the playing video from Watch later/,
    'the dock chip says the tap removes, because that is what it does');

  // And the tap goes the way the words say: it removes.
  await p.click('#miniLater');
  await p.waitForTimeout(900);
  const removed = await read();
  assert.equal(removed.card, UNSAVED, 'tapping the dock chip while saved removes the video from Watch later');
  assert.equal(removed.chip, UNSAVED, 'and the chip says so');
  assert.equal(removed.pressed, 'false', 'and it is unpressed again');

  // The other direction: save from the dock and the card follows.
  await p.click('#miniLater');
  await p.waitForTimeout(900);
  const back = await read();
  assert.equal(back.card, SAVED, 'saving from the dock chip saves the video');
  assert.equal(back.chip, SAVED, 'and both surfaces read the same thing');

  // The longer label is inside the dock and did not push the row into a scroll or the dock into a new line.
  assert.equal(back.insideDock, true, 'the chip sits inside the dock at 1280x900');
  assert.equal(back.rowOverflows, false, 'the tools row does not overflow sideways');
  console.log('  dock measured: unsaved ' + JSON.stringify(start) + ' saved ' + JSON.stringify(back));
  // The state word makes the chip 12 px wider (104 -> 116), which moves one chip onto a ninth row in a tray that already
  // scrolls - 24 chips in eight rows inside 239 px. Nothing outside the tray moves, and the chip is reachable: scrolled to
  // the tray's end it sits inside the dock.
  const reach = await p.evaluate(() => {
    const t = document.getElementById('miniTools'), m = document.getElementById('miniLater');
    t.scrollTop = t.scrollHeight;
    const mr = m.getBoundingClientRect(), dr = document.getElementById('playerDock').getBoundingClientRect();
    return mr.top >= dr.top - 1 && mr.bottom <= dr.bottom + 1 && mr.width > 0;
  });
  assert.equal(reach, true, 'the chip is inside the dock once the tool tray is scrolled to its end');
  assert.equal(back.chipH, start.chipH, 'and the chip is the same height as every other chip in the row');
  assert.ok(Math.abs(back.dockH - start.dockH) <= 6, 'the dock is the same size, within the wobble its own rows already have');

  assert.deepEqual(errors, [], 'no page errors');
});
