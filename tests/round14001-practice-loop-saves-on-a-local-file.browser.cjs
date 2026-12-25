// w6: "Save current A-B" refused a loop that was set on a local file - it stored loops only under a YouTube id, and a
// file has none, so it answered "Set A and B first" over a visible "A 0:02 / B 0:08 - Loop active" and saved nothing.
// Measured on the base with a real mp4: rows 0, vp-practice-loops.v1 empty, that line on screen. The loop now saves
// under the file's own key, keeps its row across a reload, and plays back as a loop.
const assert = require('node:assert/strict');
const path = require('node:path');

const FILE = path.resolve(__dirname, 'round9218-thirty-seconds.mp4');
const ASK = 'Set A and B first, then save your practice loop.';

require('./round538-harness.cjs')(async ({ p }) => {
  const open = async () => {
    await p.setInputFiles('#lpFile', [FILE]);
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.duration > 0; }, null, {timeout: 20000});
    await p.evaluate(() => { const v = document.getElementById('lpVideo'); if (v) { v.pause(); v.currentTime = 0; } });
    await p.waitForTimeout(400);
  };
  const seek = async (t) => {
    await p.evaluate((tt) => { const v = document.getElementById('lpVideo'); if (v) { v.pause(); v.currentTime = tt; } }, t);
    await p.waitForFunction((tt) => { const v = document.getElementById('lpVideo'); return v && Math.abs(v.currentTime - tt) < 0.4; }, t, {timeout: 8000}).catch((e) => { throw new Error('round14001-practice-loop-saves-on-a-local-file: the file never reached the saved loop position within its timeout - the state this guard reads next is the file at that second, so a timeout here is the finding, not a slow box: ' + e.message); });
  };
  const save = async (name) => {
    await p.evaluate((n) => { const el = document.getElementById('practiceName'); if (el) { el.value = n; el.dispatchEvent(new Event('input', {bubbles: true})); } }, name);
    await p.locator('#practiceSave').click().catch(() => {});
    await p.waitForTimeout(700);
  };
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, {timeout: 60000});
  await p.evaluate(() => { const k = document.getElementById('langOfferEn'); if (k) k.click(); });
  await p.waitForTimeout(400);
  await open();

  // 2. no A-B: the old line is right there
  await save('No loop');
  const refused = await p.evaluate(() => ({ toast: (document.getElementById('vpToast') || {}).textContent || '', rows: document.querySelectorAll('#practiceList .row').length }));
  assert.equal(refused.rows, 0, 'a save without A and B made a row');
  assert.equal(refused.toast.trim(), ASK, 'without A and B the card must ask for them - got ' + JSON.stringify(refused.toast));

  // 1. A-B set on a local file: the loop saves, is stored, and survives a reload
  await seek(2);
  await p.locator('#lpSetA').click().catch(() => {});
  await p.waitForTimeout(250);
  await seek(8);
  await p.locator('#lpSetB').click().catch(() => {});
  await p.waitForTimeout(350);
  const loop = await p.evaluate(() => (document.getElementById('lpLoopMsg') || {}).textContent || '');
  assert.match(loop, /A 0:0?2/, 'premise: the local loop is not set - ' + JSON.stringify(loop));
  await save('Local loop');
  const saved = await p.evaluate(() => ({
    rows: document.querySelectorAll('#practiceList .row').length,
    stored: (localStorage.getItem('vp-practice-loops.v1') || ''),
    toast: (document.getElementById('vpToast') || {}).textContent || '',
  }));
  assert.equal(saved.rows, 1, 'the loop was set and the card still shows ' + saved.rows + ' rows, saying ' + JSON.stringify(saved.toast));
  assert.match(saved.stored, /round9218-thirty-seconds\.mp4\|/, 'the loop was not stored under the file: ' + JSON.stringify(saved.stored.slice(0, 120)));

  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, {timeout: 60000});
  await p.evaluate(() => { const k = document.getElementById('langOfferEn'); if (k) k.click(); });
  await open();
  const afterReload = await p.evaluate(() => document.querySelectorAll('#practiceList .row').length);
  assert.equal(afterReload, 1, 'the saved loop did not come back after a reload (rows ' + afterReload + ')');

  // 3. the saved loop plays as a loop between its own two ends
  await p.evaluate(() => { const b = document.querySelector('#practiceList .row button'); if (b) b.click(); });
  await p.waitForTimeout(600);
  const samples = [];
  for (let i = 0; i < 26; i++) {
    samples.push(await p.evaluate(() => Number(((document.getElementById('lpVideo') || {}).currentTime || 0).toFixed(2))));
    await p.waitForTimeout(400);
  }
  const inRange = samples.filter((t) => t >= 1.5 && t <= 8.6).length;
  const wrapped = samples.some((t, i) => i > 0 && t < samples[i - 1] - 1);
  assert.ok(inRange >= samples.length - 2, 'the loop left its own range: ' + JSON.stringify(samples));
  assert.ok(wrapped, 'the loop never wrapped back to its start: ' + JSON.stringify(samples));
  console.log('PROBE PASS practice-loop local file: rows=1 stored-under-file reload-kept loop-wrapped samples=' + samples.length + ' range=[' + samples[0] + '..' + Math.max.apply(null, samples) + ']');
}).catch((e) => { console.error('PROBE FAIL', e && e.message); process.exit(1); });
