// GUARD-BUDGET: 60 s - measured against a 5 s default; it seeds the shelf and the place store and presses Hide.
// Run: node tests/round13426-hiding-an-old-row-keeps-the-other-files-place.browser.cjs
// Round 13426 (lane 13): hiding a shelf row takes its saved place with it. Since round 13391 a device file has a row of its own,
// keyed by name, size and modified time, and two files under one name are two rows with two places - but a row written BEFORE
// round 13391 is keyed by the bare name, and hiding it still deletes every place stored under that name. So a person who hides
// the old row for clip.mp4 loses where they were in the other clip.mp4, which they never touched, and the app says only "Hidden".
const assert = require('node:assert/strict');
const fs = require('node:fs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  const A = 'file:clip.mp4|384238|1797970000000';
  const B = 'file:clip.mp4|125602|1797970001000';
  await p.evaluate((keys) => {
    localStorage.setItem('vp-lphist.v1', JSON.stringify({ 'clip.mp4': { p: 5, t: 1700000000, d: 30 } }));
    const pos = {};
    pos[keys[0]] = { t: 12, a: 1797970000 };
    pos[keys[1]] = { t: 3, a: 1797970001 };
    localStorage.setItem('vp-lp-pos.v1', JSON.stringify(pos));
  }, [A, B]);
  await p.reload();
  await p.waitForFunction(() => window.lpVideo, null, { timeout: 60000 });
  await p.waitForTimeout(800);

  const pressed = await p.evaluate(() => {
    const list = document.getElementById('lpRecsList505');
    const lis = Array.from(list.querySelectorAll('li'));
    // the row written before round 13391 is the history row - it says how many times the file was opened
    const row = lis.find((li) => /Played 5 times/.test(li.textContent));
    if (!row) return 'no old row: ' + lis.map((li) => li.textContent.trim().slice(0, 30)).join(' | ');
    const hide = row.querySelector('.pl-del') || row.querySelectorAll('button')[1];
    if (!hide) return 'no hide button';
    hide.click();
    return row.textContent.trim().slice(0, 40);
  });
  await p.waitForTimeout(900);

  const pos = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-lp-pos.v1') || '{}'); } catch (e) { return {}; } });
  const hist = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-lphist.v1') || '{}'); } catch (e) { return {}; } });
  assert.ok(!('clip.mp4' in hist), 'hiding the old row hides it, saw ' + JSON.stringify(hist));
  assert.ok(pos[B], 'the other file under the same name keeps its saved place, saw ' + JSON.stringify(pos) + ' after pressing Hide on "' + pressed + '"');

  console.log('PASS 13426: hiding a row written before 13391 hides that row and leaves the other file under the same name its place');
  process.exit(0);
}).catch((e) => { console.error('FAIL 13426: ' + e.message); process.exit(1); });
