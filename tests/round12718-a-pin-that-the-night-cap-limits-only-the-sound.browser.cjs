// Run with: node tests/round12718-a-pin-that-the-night-cap-limits-only-the-sound.browser.cjs
//
// Round 12718 (lane 11, the settings sentences). The Night volume row says: "Between 10 pm and 7 am the volume is capped
// at the level you pick. Your normal volume stays saved for the day."
//
// A pin, test-only, of the three things that sentence promises, measured with the page clock at 23:30 and then 07:05:
// with nothing picked the player is left at the saved level; at night it is left at the picked cap and the label says
// why; and at 7 am it is left at the saved daytime level again - not the capped one - so the cap only ever limited the
// sound. Each phase reads the level the player is left at, which is what the person hears.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.clock.install({ time: new Date('2026-12-19T23:30:00') });
  const fake = require('./fake-player-iframe.cjs');
  const sent = async () => (await fake.commands(p)).filter((c) => c.func === 'setVolume').map((c) => c.args[0]);
  const last = async () => { const a = await sent(); return a[a.length - 1]; };
  const label = () => p.evaluate(() => { const e = document.getElementById('volLabel'); return e ? e.textContent : ''; });
  const boot = async (prefs) => {
    await p.evaluate((prefs) => {
      localStorage.clear();
      localStorage.setItem('vp-prefs.v1', JSON.stringify(Object.assign({ lang: 'en', langPick360: true, lowFxHinted: true }, prefs)));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    }, prefs);
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await fake.install(p);
    await p.evaluate(() => { document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'; document.getElementById('loadBtn').click(); });
    await p.waitForTimeout(2500);
    const frame = await fake.playerFrame(p);
    // the player's own level is the level the person saved, so its echo cannot be mistaken for the cap
    await frame.evaluate(() => { if (window.__fakeState) window.__fakeState.volume = 80; reply({ event: 'infoDelivery', info: { currentTime: 5, duration: 200, muted: false, volume: 80 } }); });
    await frame.evaluate(() => reply({ event: 'onStateChange', info: 1 }));
    await p.waitForTimeout(900);
  };

  // Nothing picked: the level the person saved is what the player is left at, at night as in the day.
  await boot({ volume: 80, nightVol: 0 });
  assert.equal(await last(), 80, 'with the night cap off, the player is left at the saved level');
  assert.equal(await label(), '80%', 'and the label carries no cap');

  // The cap at night: the player is left at the picked level and the label names the level and the reason.
  await boot({ volume: 80, nightVol: 30 });
  assert.equal(await last(), 30, 'at 23:30 the player is left at the picked cap');
  assert.match(await label(), /^30%.*night cap/, 'and the label reads the capped level with the reason: ' + await label());

  // 7 am: the cap lifts to the saved daytime level, not to the capped one.
  await p.clock.setSystemTime(new Date('2026-12-19T07:05:00'));
  await p.clock.runFor(31000);
  await p.waitForTimeout(500);
  assert.equal(await last(), 80, 'after 7 am the player is left at the saved level, not the capped one: ' + JSON.stringify(await sent()));
  assert.equal(await label(), '80%', 'and the label drops the cap: ' + await label());

  assert.deepEqual(errors, []);
  console.log('round12718: the night cap limits only the sound, and 7 am restores the saved level');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
