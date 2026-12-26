// Run: node tests/round-w28-the-speed-card-reaches-a-local-file.browser.cjs
//
// w28: the Speed card is the app's speed setting, and round 9714 made it the speed a local file opens at ("The Speed
// setting is a default for every player, not just the embedded one"). But every control in that card applied the pick
// with `send("setPlaybackRate")` - the embedded player's channel - and nothing else. So with a file open, tapping 1.5x
// lit the 1.5x chip, wrote prefs.speed and left the file running at 1x, and the app said nothing. The card claimed a
// speed the video was not playing at.
//
// Measured on the page a person drives: the file's own rate, the card's lit chip, and the local card's row. The second
// scenario is the control - a link still gets its speed through the player - so a fix that only ever writes the local
// element cannot pass this guard.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, openSource }) => {
  const fake = require('./fake-player-iframe.cjs');
  const play = require('./play-link.cjs');
  await p.setViewportSize({ width: 1280, height: 900 });
  await boot();
  await fake.install(p);

  const read = () => p.evaluate(() => {
    const lit = (id) => [...document.querySelectorAll('#' + id + ' .chip')].filter((c) => c.classList.contains('active')).map((c) => c.dataset.value || c.textContent);
    return {
      rate: window.lpVideo ? window.lpVideo.playbackRate : null,
      card: lit('speedChips'),
      localRow: lit('lpSpeeds'),
      prefs: (() => { try { return JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').speed; } catch (e) { return 'unreadable'; } })()
    };
  });

  const opened = await openSource();
  assert.ok(opened.ready >= 2, 'premise: a local file is open and readable: ' + JSON.stringify(opened));
  await p.waitForTimeout(600);
  const before = await read();
  assert.equal(before.rate, 1, 'premise: the file opens at 1x, it opened at ' + before.rate);
  assert.deepEqual(before.card, ['1'], 'premise: and the card shows 1x as the speed in use: ' + JSON.stringify(before.card));

  // 1. a chip in the Speed card
  const clicked = await p.evaluate(() => {
    const c = [...document.querySelectorAll('#speedChips .chip')].find((x) => String(x.dataset.value) === '1.5');
    if (!c) return false;
    c.click(); return true;
  });
  assert.equal(clicked, true, 'premise: the card has a 1.5x chip to press');
  await p.waitForTimeout(500);
  const afterChip = await read();
  assert.deepEqual(afterChip.card, ['1.5'], 'the card lights the speed the person just picked: ' + JSON.stringify(afterChip.card));
  assert.equal(afterChip.rate, 1.5, 'the file plays at the speed the card shows - the card said 1.5x and the file ran at ' + afterChip.rate + 'x');
  assert.deepEqual(afterChip.localRow, ['1.5x'], 'and the local card\'s own row agrees with it: ' + JSON.stringify(afterChip.localRow));

  // 2. the card's custom speed box
  await p.evaluate(() => { const i = document.getElementById('speedCustom'); i.value = '0.75'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.click('#speedCustomGo');
  await p.waitForTimeout(500);
  const afterCustom = await read();
  assert.equal(afterCustom.rate, 0.75, 'a custom speed typed into the card reaches the file too - it typed 0.75 and the file ran at ' + afterCustom.rate + 'x');
  assert.deepEqual(afterCustom.card, ['0.75'], 'and the card lights it: ' + JSON.stringify(afterCustom.card));

  // 3. the control: a link still gets its speed through the player
  await play.playLink(p, { installed: true, url: 'https://www.youtube.com/watch?v=eeeeeeeeeee' });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const c = [...document.querySelectorAll('#speedChips .chip')].find((x) => String(x.dataset.value) === '1.75'); if (c) c.click(); });
  await p.waitForTimeout(800);
  const st = await fake.playerFrame(p).evaluate(() => window.__fakeState);
  assert.equal(st.rate, 1.75, 'a link plays at the speed the card shows: the card said 1.75x and the player was told ' + st.rate + 'x');
  console.log('PASS the Speed card reaches the file that is playing (' + afterChip.rate + 'x, then ' + afterCustom.rate + 'x) and still reaches a link (' + st.rate + 'x)');
}).catch((e) => { console.error(e); process.exitCode = 1; });
