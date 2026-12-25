// Round 13096 (w3-storage): a ceiling caps what reaches the player, not the level the person saved.
//
// app-1's echo handler guarded the player's volume report with the night cap and not with the volume ceiling: with the
// ceiling at 50 and the slider at 90 the app sends 50, the player reports 50 back, and prefs.volume became 50 - the slider
// dropped to the ceiling and the saved level was gone. The guard states the property rather than the chips: whatever the
// caps are, a report at the level the app itself is sending is that cap's echo and must not rewrite the saved level.
//
// Three cases: the ceiling (50 with the slider at 90), the night cap as a control (its function stubbed to 40, because the
// real one only fires between 22:00 and 07:00), and a ceiling outside the offered chips (60), which the app does not apply
// at all - so the saved level must survive there too, and a hardcoded list of chip values would fail this case.
//
// GUARD-BUDGET: 120 s - three boots and three link plays, and alone each play takes seconds.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const fake = require('./fake-player-iframe.cjs');
  const play = require('./play-link.cjs');
  await p.context().route('**/oembed**', (r) => r.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ title: 'Ceiling probe', author_name: 'Probe Channel' })
  }));

  const seed = (prefs) => p.evaluate((v) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify(Object.assign({ lang: 'en', langPick360: true, lowFxHinted: true }, v)));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
  }, prefs);

  const volumes = async () => (await fake.commands(p)).filter((c) => c.func === 'setVolume').map((c) => Number(c.args[0]));

  const read = () => p.evaluate(() => {
    let prefs = {};
    try { prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); } catch (e) { prefs = {}; }
    const slider = document.getElementById('vol');
    const label = document.getElementById('volLabel');
    return { saved: prefs.volume, slider: slider ? Number(slider.value) : null, label: label ? label.textContent.trim() : null };
  });

  // Case 1: the ceiling holds the player at 50 while the person saved 90.
  await seed({ volume: 80, volCeil: 50 });
  await boot();
  await fake.install(p);
  await play.playLink(p);
  await p.waitForTimeout(1500);
  // The slider is what the person touches: set it to 90 and let the app answer the way it answers a drag.
  await p.evaluate(() => { const s = document.getElementById('vol'); s.value = '90'; s.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(2500);
  const sent1 = await volumes();
  const one = await read();
  assert.ok(sent1.indexOf(50) >= 0, 'the ceiling is applied to the player (sent ' + JSON.stringify(sent1) + ')');
  assert.equal(one.slider, 90, 'the ceiling does not drag the slider down to itself; it reads ' + one.slider);
  assert.equal(one.saved, 90, 'and the level the app holds and would save next is still the person\'s; it reads ' + one.saved);
  assert.match(String(one.label), /50% \(volume ceiling\)/, 'the label names the level the app plays at and the cap that is holding it; it reads ' + JSON.stringify(one.label));

  // Case 2, the control: the night cap's exclusion still works. nightOn() is 22:00-07:00, so the cap is stubbed rather
  // than waiting for the clock.
  await seed({ volume: 80, volCeil: 100 });
  await boot();
  await p.evaluate(() => { window.__vpNightCap8477 = function () { return 40; }; });
  await fake.install(p);
  await play.playLink(p);
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const s = document.getElementById('vol'); s.value = '90'; s.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(2500);
  const sent2 = await volumes();
  const two = await read();
  assert.ok(sent2.indexOf(40) >= 0, 'control: the night cap is applied to the player (sent ' + JSON.stringify(sent2) + ')');
  assert.equal(two.saved, 90, 'control: the night cap does not rewrite the saved level either; it reads ' + two.saved);

  // Case 3: a ceiling the chips do not offer. The app does not apply it, and either way the saved level must survive -
  // a guard that only checked the three chip values would pass while the code held a list it cannot keep.
  await seed({ volume: 80, volCeil: 60 });
  await boot();
  await fake.install(p);
  await play.playLink(p);
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const s = document.getElementById('vol'); s.value = '90'; s.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(2500);
  const sent3 = await volumes();
  const three = await read();
  assert.ok(sent3.indexOf(90) >= 0, 'a ceiling outside the chips is not applied to the player at all (sent ' + JSON.stringify(sent3) + ')');
  assert.equal(three.saved, 90, 'and the saved level survives there too; it reads ' + three.saved);

  assert.deepEqual(errors, []);
  console.log('PASS a ceiling caps the player and not the saved level (ceiling 50 with 90 saved, night cap as control, '
    + 'and a ceiling outside the chips leaves it alone)');
}).catch(error => { console.error(error); process.exitCode = 1; });
