// Round 12774 (w16): the player's favourite button toggles a stored fact, and it says whether it is one only in its words -
// "Add to favourites" becomes "In favourites". A screen reader does not reliably re-announce the name of the button the
// person is standing on, so the state is invisible there. The mini player already carries the same fact as aria-pressed
// ("Remove the playing video from favourites", aria-pressed="true"), so the app promises toggle state for this one fact
// in one place and not in the other. This asserts the promise, not the words: the words already work.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.waitForTimeout(1200);
  await fake.install(p);
  await p.evaluate(() => {
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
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
  assert.ok(await fake.waitForCommand(p, 'setVolume', 15000), 'the app is talking to the player');

  const seen = await p.evaluate(async () => {
    const f = document.getElementById('favBtn');
    const snap = () => ({ pressed: f.getAttribute('aria-pressed'), text: (f.textContent || '').trim() });
    const before = snap();
    f.click();
    await new Promise((r) => setTimeout(r, 250));
    const after = snap();
    f.click();
    await new Promise((r) => setTimeout(r, 250));
    return { before, after, back: snap() };
  });
  console.log('favourite: ' + JSON.stringify(seen));

  assert.equal(seen.before.pressed, 'false', 'the favourite button says it is not a favourite yet (' + JSON.stringify(seen.before) + ')');
  assert.equal(seen.after.pressed, 'true', 'and says it is one once it is pressed (' + JSON.stringify(seen.after) + ')');
  assert.equal(seen.back.pressed, 'false', 'and says so again when pressed back (' + JSON.stringify(seen.back) + ')');
});
