// A link that carries a queue (?v=...&q=...) opens the video and, because the queue belongs to the video being
// played, the queue already on this device is emptied on the way in - with no word. Round 15380: the line names it
// and Alt+Z puts the old queue back.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, origin }) => {
  const up = [['upnext00001', 'Up one'], ['upnext00002', 'Up two'], ['upnext00003', 'Up three']];
  const carried = Buffer.from(JSON.stringify({ v: up }), 'utf8').toString('base64url');
  const seed = (n) => { const q = []; for (let i = 1; i <= n; i++) q.push({ id: 'hoseed' + String(i).padStart(4, '0'), title: 'S' + i }); return q; };

  await p.addInitScript((queue) => {
    // the script also runs on the blank document a fresh tab starts on, where storage is denied
    try {
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue, hist: [], favs: [], later: [] }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    } catch (e) {}
  }, seed(50));
  await p.goto(origin + '/?v=dQw4w9WgXcQ&from=5&q=' + carried, { waitUntil: 'domcontentloaded', timeout: 20000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1600);
  const said = await p.evaluate(() => ({
    line: ((document.getElementById('queueModeMsg') || {}).textContent || '').trim(),
    toast: ((document.getElementById('vpToast') || {}).textContent || '').trim(),
    queue: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length
  }));
  assert.equal(said.queue, 0, 'the load emptied the queue, as the play queue does: ' + said.queue);
  const both = said.line + ' | ' + said.toast;
  assert.match(both, /replaced yours/, 'the line says the link replaced the queue: ' + both);
  assert.match(both, /50/, 'and names how many videos went: ' + both);
  assert.match(both, /Alt\+Z/, 'and how to get them back: ' + both);

  await p.keyboard.press('Alt+z');
  await p.waitForTimeout(1500);
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  const back = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length);
  assert.equal(back, 50, 'Alt+Z puts the old queue back: ' + back);

  // a link with no queue in it says nothing about one
  await p.addInitScript((queue) => {
    try { localStorage.setItem('vp-library.v1', JSON.stringify({ queue, hist: [], favs: [], later: [] })); } catch (e) {}
  }, seed(50));
  await p.goto(origin + '/?v=dQw4w9WgXcQ&from=5', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1400);
  const quiet = await p.evaluate(() => (((document.getElementById('queueModeMsg') || {}).textContent || '') + ' | ' + ((document.getElementById('vpToast') || {}).textContent || '')).trim());
  assert.doesNotMatch(quiet, /replaced yours/, 'a link with no queue says nothing about one: ' + quiet);

  assert.deepEqual(errors, []);
  console.log('PASS a link that carries a queue says what it did to yours, and Alt+Z brings it back');
}).catch(e => { console.error(e); process.exitCode = 1; });
