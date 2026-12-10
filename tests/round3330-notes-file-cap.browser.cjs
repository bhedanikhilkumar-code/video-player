// The notes-file import (a text file of youtu.be links and notes) had no 200 cap, so it pushed the
// notes list past the limit the backup import and the rest of the app enforce, and said nothing
// about the ones that did not fit.
const assert = require('node:assert/strict');
const notes200 = () => { const o = {}; for (let i = 0; i < 200; i++) o['ph' + String(i + 1).padStart(9, '0')] = 'phone note ' + (i + 1); return o; };
const file = ['https://youtu.be/bk000000001', 'first imported note', '----', 'https://youtu.be/bk000000002', 'second imported note'].join('\n');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(n => { localStorage.setItem('vp-notes.v1', JSON.stringify(n)); localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })); }, notes200());
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.locator('#notesFileIn').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from(file) });
  const toastText = await p.evaluate(() => new Promise(resolve => {
    const seen = [];
    const grab = () => { const t = document.getElementById('vpToast'); if (t && t.textContent) seen.push(t.textContent); };
    const iv = setInterval(grab, 100);
    setTimeout(() => { clearInterval(iv); resolve(seen.join(' | ')); }, 1200);
  }));
  assert.match(toastText, /notes list is full: 2/, 'the import says the two notes did not fit: ' + toastText.slice(0, 200));
  const n = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('vp-notes.v1') || '{}')).length);
  assert.equal(n, 200, 'the list stays at its two hundred: ' + n);
  assert.deepEqual(errors, []);
  console.log('PASS the notes-file import respects the 200 cap and says what did not fit');
}).catch(e => { console.error(e); process.exitCode = 1; });
