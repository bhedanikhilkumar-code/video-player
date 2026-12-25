// Run with: node tests/round9888-lane13-the-song-surfaces-slider-is-named-in-the-chosen-language.browser.cjs
//
// Round 9888 (lane 13): the song surface's slider is named in the language the person chose.
//
// The surface translates its words through the app's dictionary, and the slider's accessible name was a fixed English
// "Seek" in the markup. Measured with the page in Hindi: the state read "चल रहा है" and the control "रोकें", while the
// slider still announced itself as "Seek" - the one control a screen reader user has to find, in a language they did not
// choose.
const assert = require('node:assert/strict');
const wav = require('./round799-sqrt-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(wav());
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.loop = true; return v.play().catch(() => {}); });
  await p.waitForTimeout(800);
  await p.evaluate(() => document.getElementById('lpFullBtn').click());
  await p.waitForTimeout(800);

  const label = () => p.evaluate(() => document.getElementById('lpAudioFsBar').getAttribute('aria-label'));
  assert.equal(await label(), 'Seek', 'in English the slider is called Seek');

  // the person switches the page to Hindi
  await p.evaluate(() => document.getElementById('langBtn').click());
  await p.waitForTimeout(1200);
  const hi = await p.evaluate(() => ({
    label: document.getElementById('lpAudioFsBar').getAttribute('aria-label'),
    state: document.getElementById('lpAudioFsState').textContent,
    toggle: document.getElementById('lpAudioFsToggle').textContent
  }));
  assert.notEqual(hi.state, 'Playing', 'the surface itself is in Hindi: ' + hi.state);
  assert.notEqual(hi.label, 'Seek', 'and the slider is named in Hindi too, not left in English: ' + hi.label);
  assert.match(hi.label, /[\u0900-\u097F]/, 'with Devanagari in the name: ' + hi.label);

  assert.deepEqual(errors, []);
  console.log('PASS the song surface slider is named in the chosen language, like every other word on the surface.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
