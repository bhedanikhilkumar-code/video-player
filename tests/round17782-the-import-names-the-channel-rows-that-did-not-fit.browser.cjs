// Round 17782 (lane w11): the backup import counted the channel memories that fit and said nothing about the ones the
// 30 cap refused.
//
// The four per-channel stores keep 30 channels each (CHAN_CAP, and the feature text says "Up to 30 channels"). The import
// loop for each of them returned as soon as the store held 30, so a backup carrying 31 volumes, speeds, qualities and
// captions restored 30 of each and the line read only "Channel volumes restored: 30." Measured on 3ad7e1f9 at 390x844:
// store vp-chanvol.v1/vp-chanspeed.v1/vp-chanqual.v1/vp-chancc.v1 all held 30 rows and the line named no row that did not
// fit, while the chip that saves one channel by hand says "Some did not fit - saved channels stop at 30." (round 9839).
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const stores = ['vp-chanvol.v1', 'vp-chanspeed.v1', 'vp-chanqual.v1', 'vp-chancc.v1'];
  const mk = (n, only) => {
    const vol = {}, spd = {}, qual = {}, cc = {};
    for (let i = 0; i < n; i++) {
      if (!only || only === 'vol') vol['Channel ' + i] = 10 + i;
      if (!only || only === 'spd') spd['Channel ' + i] = 1.25;
      if (!only || only === 'qual') qual['Channel ' + i] = 'hd720';
      if (!only || only === 'cc') cc['Channel ' + i] = true;
    }
    return { app: 'hd-video-player', version: 2, queue: [], favourites: [], playlists: [], later: [], hist: [],
      chanVols: vol, chanSpeeds: spd, chanQuals: qual, chanCcs: cc, settings: {} };
  };
  const fresh = async () => {
    await p.evaluate((keys) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [], playlists: [] }));
      keys.forEach((k) => localStorage.removeItem(k));
    }, stores);
    await boot();
    await p.waitForTimeout(1500);
  };
  // rule 39: the import line is polled in 200 ms steps for three seconds
  const importAndRead = async (file) => {
    const input = await p.$('#libImportFile');
    assert.ok(input, 'the library card holds the backup import input');
    await input.setInputFiles(file);
    let text = '';
    for (let i = 0; i < 15; i++) {
      const t = await p.evaluate(() => { const m = document.getElementById('libBackupMsg'); return m ? (m.textContent || '').replace(/\s+/g, ' ').trim() : ''; });
      if (t) text = t;
      await p.waitForTimeout(200);
    }
    const held = await p.evaluate((keys) => {
      const o = {};
      keys.forEach((k) => { try { o[k] = Object.keys(JSON.parse(localStorage.getItem(k) || '{}')).length; } catch (e) { o[k] = -1; } });
      return o;
    }, stores);
    return { text, held };
  };

  // 1. a backup carrying 31 rows for every per-channel store: the 30 cap keeps 30 and the line says the 4 that did not fit
  await fresh();
  const full = '/tmp/round17782-full.json';
  fs.writeFileSync(full, JSON.stringify(mk(31)));
  const a = await importAndRead(full);
  assert.deepEqual(a.held, { 'vp-chanvol.v1': 30, 'vp-chanspeed.v1': 30, 'vp-chanqual.v1': 30, 'vp-chancc.v1': 30 },
    'the stores keep their 30 channels each: ' + JSON.stringify(a.held));
  assert.ok(a.text.includes('Channel volumes restored: 30.'), 'the line still names the volumes that did fit: ' + a.text);
  assert.ok(a.text.includes('4 channel memories did not fit - saved channels stop at 30.'),
    'the line names the 4 channel memories the 30 cap refused: ' + a.text);

  // 2. a backup that fits says nothing about a cap
  await fresh();
  const small = '/tmp/round17782-small.json';
  fs.writeFileSync(small, JSON.stringify(mk(3)));
  const b = await importAndRead(small);
  assert.deepEqual(b.held, { 'vp-chanvol.v1': 3, 'vp-chanspeed.v1': 3, 'vp-chanqual.v1': 3, 'vp-chancc.v1': 3 },
    'a backup that fits lands whole: ' + JSON.stringify(b.held));
  assert.ok(b.text.includes('Channel volumes restored: 3.'), 'the small import names its 3 volumes: ' + b.text);
  assert.ok(!/did not fit/.test(b.text), 'a backup that fits says nothing about a cap: ' + b.text);

  // 3. one row over the cap reads in the singular
  await fresh();
  const one = '/tmp/round17782-one.json';
  fs.writeFileSync(one, JSON.stringify(mk(31, 'vol')));
  const c = await importAndRead(one);
  assert.equal(c.held['vp-chanvol.v1'], 30, 'the volume store keeps 30: ' + JSON.stringify(c.held));
  assert.ok(c.text.includes('1 channel memory did not fit - saved channels stop at 30.'),
    'one row over the cap reads in the singular: ' + c.text);

  console.log('PASS the import names the channel memories the 30 cap refused (4 together, 1 alone, none when the backup fits)');
});
