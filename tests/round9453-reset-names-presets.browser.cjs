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
  assert.ok(/saved looks, picture presets, the names you gave videos, your badges and your best streaks/i.test(said), 'and it names the things the person made and earned that also stay (' + said.slice(0, 160) + ')');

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

  // The sentence has to say the same thing in the app's other two languages: a promise that only exists
  // in English is the one that breaks. Round 9455 added the badges and the best streaks to it, so the
  // clause is checked whole, in all three.
  const CLAUSES = [
    ['en', /your badges and your best streaks/, /your saved looks, picture presets, the names you gave videos/],
    ['hi', /\u0906\u092a\u0915\u0947 \u092c\u0948\u091c \u0914\u0930 \u0906\u092a\u0915\u0940 \u0938\u0930\u094d\u0935\u0936\u094d\u0930\u0947\u0937\u094d\u0920 \u0938\u094d\u091f\u094d\u0930\u0940\u0915/, /\u0906\u092a\u0915\u0947 \u0938\u0947\u0935 \u0915\u093f\u090f \u0932\u0941\u0915, \u0924\u0938\u094d\u0935\u0940\u0930 \u092a\u094d\u0930\u0940\u0938\u0947\u091f, \u0935\u0940\u0921\u093f\u092f\u094b \u0915\u094b \u0926\u093f\u090f \u0906\u092a\u0915\u0947 \u0928\u093e\u092e/],
    ['gu', /\u0aa4\u0aae\u0abe\u0ab0\u0abe \u0aac\u0ac5\u0a9c \u0a85\u0aa8\u0ac7 \u0aa4\u0aae\u0abe\u0ab0\u0ac0 \u0ab6\u0acd\u0ab0\u0ac7\u0ab7\u0acd\u0aa0 \u0ab8\u0acd\u0a9f\u0acd\u0ab0\u0ac0\u0a95/, /\u0aa4\u0aae\u0abe\u0ab0\u0abe \u0ab8\u0abe\u0a9a\u0ab5\u0ac7\u0ab2\u0abe \u0ab2\u0ac1\u0a95, \u0a9a\u0abf\u0aa4\u0acd\u0ab0 \u0aaa\u0acd\u0ab0\u0ac0\u0ab8\u0ac7\u0a9f, \u0ab5\u0abf\u0aa1\u0abf\u0aaf\u0acb\u0aa8\u0ac7 \u0a86\u0aaa\u0ac7\u0ab2\u0abe\u0a82 \u0aa4\u0aae\u0abe\u0ab0\u0abe\u0a82 \u0aa8\u0abe\u0aae/],
  ];
  for (const [lang, earned, made] of CLAUSES) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(() => { const b = document.getElementById('resetAllBtn'); b.scrollIntoView(); b.click(); });
    await p.waitForSelector('#vpAskBg');
    await p.waitForTimeout(300);
    const said = await p.evaluate(() => document.querySelector('#vpAskBg').textContent.replace(/\s+/g, ' '));
    assert.match(said, made, lang + ': the dialog names the things the person made (' + said.slice(0, 120) + ')');
    assert.match(said, earned, lang + ': and the things they earned, badges and best streaks (' + said.slice(0, 160) + ')');
    await p.evaluate(() => { const bg = document.getElementById('vpAskBg'); bg.querySelectorAll('button')[0].click(); });
    await p.waitForTimeout(300);
  }

  assert.deepEqual(errors, []);
  console.log('PASS Reset to default clears the settings and keeps the looks, presets and video names the person made');
}).catch((e) => { console.error(e); process.exitCode = 1; });
