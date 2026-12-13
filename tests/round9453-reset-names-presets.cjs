// Round 9453 (w2): Reset to default cleared three things the person made and named, because they are
// kept inside the preferences blob rather than in stores of their own: saved looks (round 301), picture
// presets (round 266) and the names given to videos (round 480). Round 9209 drew the line - the reset
// clears settings and keeps what the person made - for the stores that live in their own keys, so notes,
// tags, the library and the stats survived while a reader's four looks, six presets and twenty renamed
// videos went with the volume and the theme. The dialog's kept half says so now, and the handler carries
// the three across.
const assert = require('node:assert/strict');

const LOOKS = [{ name: 'Evening', theme: 'midnight', accent: 'purple', accentCustom: '#7a4fd0', palette534: '' }];
const PRESETS = [{ name: 'Night', picBright: 70, picContrast: 80, picSat: 90 }];
const NAMES = { dQw4w9WgXcQ: 'Wedding clip' };

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(({ looks, presets, names }) => {
    const k = 'vp-prefs.v1';
    const v = JSON.parse(localStorage.getItem(k) || '{}');
    v.lang = 'en'; v.langPick360 = true;
    v.looks301 = looks; v.picturePresets = presets; v.customNames480 = names;
    v.volume = 20; v.theme = 'day'; v.picBright = 70;
    localStorage.setItem(k, JSON.stringify(v));
  }, { looks: LOOKS, presets: PRESETS, names: NAMES });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  await p.evaluate(() => { const b = document.getElementById('resetAllBtn'); b.scrollIntoView(); b.click(); });
  await p.waitForTimeout(600);
  const said = await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    return bg ? bg.textContent.replace(/\s+/g, ' ').trim() : '';
  });
  assert.ok(/queue, favourites, playlists, history and stats are kept/i.test(said), 'the dialog still says what it keeps (' + said.slice(0, 90) + ')');
  assert.ok(/saved looks, picture presets and the names you gave videos/i.test(said), 'and it names the things the person made that also stay (' + said.slice(0, 160) + ')');

  await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    const btns = bg ? bg.querySelectorAll('button') : [];
    if (btns.length) btns[btns.length - 1].click();
  });
  await p.waitForTimeout(1500);
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(800);

  const after = await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    return { looks: s.looks301, presets: s.picturePresets, names: s.customNames480, volume: s.volume, theme: s.theme, picBright: s.picBright };
  });
  assert.deepEqual(after.looks, LOOKS, 'the saved looks survive the reset');
  assert.deepEqual(after.presets, PRESETS, 'the picture presets survive the reset');
  assert.deepEqual(after.names, NAMES, 'the names given to videos survive the reset');
  // ...while the settings it promises to clear really are back to their defaults.
  assert.equal(after.theme, 'auto', 'the theme is back to its default, not carried over');
  assert.equal(after.picBright, 100, 'the picture tuning is back to its default');
  assert.equal(after.volume, 80, 'the volume is back to its default, not carried over');

  // The kept values are not just sitting in storage: the app reads them back, so the look chip and the
  // preset row the person made are on screen after the reset.
  const shown = await p.evaluate(() => ({
    looks: [...document.querySelectorAll('#myLooksRow301 button')].map((b) => b.textContent.trim()).filter((t) => t && t[0] !== '+'),
    presets: (document.getElementById('picPresetList266') || {}).textContent || '',
  }));
  assert.ok(shown.looks.includes('Evening'), 'the saved look is still on the look row (' + JSON.stringify(shown.looks) + ')');
  assert.ok(/Night/.test(shown.presets), 'the saved preset is still in the preset list (' + shown.presets.slice(0, 80) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS Reset to default clears the settings and keeps the looks, presets and video names the person made');
}).catch((e) => { console.error(e); process.exitCode = 1; });
