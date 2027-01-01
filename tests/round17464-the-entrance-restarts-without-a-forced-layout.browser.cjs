// Round 17464 (w13, landed by w11): the "Now playing" card's entrance restarted by forcing a layout read - `void infoCard.offsetHeight`
// between the class remove and the class add - and that flush sat inside the library row's click handler. Measured on a
// play click with 800 rows in the library, five clicks per run: 318.9 ms median with the flush, 256.4 without, and the
// animation still ran (infoCard carried vp-np-enter with one animation).
//
// The class is put back on the next frame now, which is a class change the browser sees across frames, so the entrance
// restarts with no forced layout. This guard holds three things:
//   1. the entrance class is NOT on the card inside the click, and IS on it a frame later, with an animation running;
//   2. under reduced motion the calm class lands instead, and no entrance animation is waited for - there is none to run;
//   3. two videos played back to back inside one frame still restart the entrance for the second.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    const rows = [];
    for (let i = 0; i < 12; i++) rows.push({ id: ('entr' + i.toString(36)).padEnd(11, 'x').slice(0, 11), title: 'Entrance ' + i, dur: 30 + i });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: rows, favs: [], later: [], hist: [] }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1500);
  await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('library'); });
  await p.waitForTimeout(400);
  const rows = await p.evaluate(() => document.querySelectorAll('#queueList li .lib-open').length);
  assert.ok(rows >= 5, 'the library drew rows to press: ' + rows);

  const card = () => p.evaluate(() => {
    const c = document.getElementById('infoCard');
    return { cls: c ? c.className : '', anims: c && c.getAnimations ? c.getAnimations().length : -1 };
  });

  // 1. the entrance
  const inside = await p.evaluate((ix) => {
    const b = document.querySelectorAll('#queueList li .lib-open')[ix];
    b.click();
    const c = document.getElementById('infoCard');
    return { cls: c ? c.className : '', anims: c && c.getAnimations ? c.getAnimations().length : -1 };
  }, 2);
  assert.doesNotMatch(inside.cls, /vp-np-(enter|calm)/, 'the click does not put the entrance class on the card itself: ' + JSON.stringify(inside));
  await p.waitForFunction(() => /vp-np-(enter|calm)/.test((document.getElementById('infoCard') || {}).className || ''), null, { timeout: 4000 });
  const after = await card();
  assert.match(after.cls, /vp-np-enter/, 'the entrance class lands a frame later: ' + JSON.stringify(after));
  assert.ok(after.anims >= 1, 'and the card is really animating, not just carrying the class: ' + JSON.stringify(after));
  await p.waitForFunction(() => !/vp-np-(enter|calm)/.test((document.getElementById('infoCard') || {}).className || ''), null, { timeout: 6000 });

  // 2. reduced motion: the calm class, no entrance animation waited for
  await p.emulateMedia({ reducedMotion: 'reduce' });
  const calmInside = await p.evaluate(() => {
    const b = document.querySelectorAll('#queueList li .lib-open')[3];
    b.click();
    const c = document.getElementById('infoCard');
    return { cls: c ? c.className : '' };
  });
  assert.doesNotMatch(calmInside.cls, /vp-np-(enter|calm)/, 'reduced motion: still nothing on the card inside the click: ' + JSON.stringify(calmInside));
  await p.waitForFunction(() => /vp-np-(enter|calm)/.test((document.getElementById('infoCard') || {}).className || ''), null, { timeout: 4000 });
  const calm = await card();
  assert.match(calm.cls, /vp-np-calm/, 'reduced motion gets the calm class, not the entrance: ' + JSON.stringify(calm));
  assert.doesNotMatch(calm.cls, /vp-np-enter/, 'and never the entrance class: ' + JSON.stringify(calm));
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await p.waitForFunction(() => !/vp-np-(enter|calm)/.test((document.getElementById('infoCard') || {}).className || ''), null, { timeout: 6000 });

  // 3. two plays inside one frame: the second still restarts the entrance
  await p.evaluate(() => {
    const b = document.querySelectorAll('#queueList li .lib-open');
    b[4].click(); b[5].click();
  });
  await p.waitForFunction(() => /vp-np-(enter|calm)/.test((document.getElementById('infoCard') || {}).className || ''), null, { timeout: 4000 });
  const twice = await card();
  assert.match(twice.cls, /vp-np-enter/, 'two plays inside one frame still leave the entrance on the card: ' + JSON.stringify(twice));
  assert.ok(twice.anims >= 1, 'and it is animating: ' + JSON.stringify(twice));

  console.log('PASS the entrance restarts a frame after the click, under reduced motion it is the calm class, and two plays in one frame still restart it (' + JSON.stringify({ after, calm, twice }) + ')');
});
