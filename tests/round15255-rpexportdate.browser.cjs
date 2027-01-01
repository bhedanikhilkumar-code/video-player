/* Round 15255 (w3-storage): a point saved as a file is named with the date on the person's own clock. */
process.env.VP_TEST_TZ = 'Asia/Kolkata';
require('./round538-harness.cjs')(async ({ p }) => {
  const assert = require('node:assert/strict');
  const boot = async () => { await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 }); await p.waitForTimeout(1200); };
  // The date on the wall clock where the person is, computed in the same zone the page runs in.
  const localToday = await p.evaluate(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });
  // The seeded point's own dates: 01:00 on the local clock is the previous day in UTC in this zone, so the two names can
  // never agree here and the guard does not depend on what time of day it is run at.
  const pointUtc = await p.evaluate(({ localToday }) => new Date(localToday + 'T01:00:00').toISOString().slice(0, 10), { localToday });
  assert.notEqual(pointUtc, localToday, 'the seeded point falls on a different UTC date than its local date (' + pointUtc + ' vs ' + localToday + ', zone ' + (await p.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone)) + ')');

  await p.evaluate(({ localToday }) => {
    // A point taken at 01:00 on the local clock today: in a zone ahead of UTC its UTC date is yesterday, which is the name
    // the single-point export used to write.
    const ts = new Date(localToday + 'T01:00:00').getTime();
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, rpOff: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'dQw4w9WgXcQ', title: 'A' }], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-restorepoints.v1', JSON.stringify([{ ts, kind: 'manual', d: { queue: [{ id: 'dQw4w9WgXcQ', title: 'A' }], favs: [], later: [], playlists: [] } }]));
  }, { localToday });
  await p.reload({ waitUntil: 'load' });
  await boot();
  // Every anchor the card clicks names its file here, so the guard reads the name the person would see without depending
  // on a download reaching the disk.
  await p.evaluate(() => {
    window.__vpDlNames = [];
    const oc = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () { try { window.__vpDlNames.push(this.download || ''); } catch (e) {} return oc.call(this); };
  });
  await p.evaluate(() => { const d = [...document.querySelectorAll('details')].find(x => /Restore points/.test(x.textContent || '')); if (d) d.open = true; });
  await p.waitForTimeout(500);
  const peek = await p.evaluate(() => {
    const rows = [...document.querySelectorAll('#rpRows > *')]; const r = rows[0];
    const b = r && [...r.querySelectorAll('button, .chip')].find(x => /^\s*Peek\s*$/i.test((x.textContent || '').trim()));
    if (!b) return 'no peek chip';
    b.click(); return 'peeked';
  });
  assert.equal(peek, 'peeked', 'the point offers its Peek chip');
  await p.waitForTimeout(700);
  const single = await p.evaluate(() => {
    const b = [...document.querySelectorAll('button, .chip')].find(x => /^\s*Save point as file\s*$/i.test((x.textContent || '').trim()));
    if (!b) return 'no save-as-file chip';
    b.click(); return 'clicked';
  });
  assert.equal(single, 'clicked', 'the peek offers "Save point as file"');
  await p.waitForTimeout(500);
  const all = await p.evaluate(() => {
    const b = document.getElementById('rpExportAll484');
    if (!b) return 'no export-all chip';
    b.click(); return 'clicked';
  });
  assert.equal(all, 'clicked', 'the card offers "Save all points as file"');
  await p.waitForTimeout(500);
  const names = await p.evaluate(() => window.__vpDlNames.slice());
  assert.equal(names.length, 2, 'both exports named a file (they named: ' + JSON.stringify(names) + ')');
  assert.equal(names[0], 'restore-point-' + localToday + '.json',
    'the single point is named with the date on the person\'s clock (it was named ' + JSON.stringify(names[0]) + ', local date ' + localToday + ', UTC date ' + pointUtc + ')');
  assert.equal(names[1], 'restore-points-' + localToday + '.json',
    'the whole-card export still names the same date (it was named ' + JSON.stringify(names[1]) + ')');
  console.log('round 15255: a point saved as a file is named with the local date, and the card export agrees');
});
