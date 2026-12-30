// Own subtitle file for YouTube videos read only SRT/VTT; an .lrc lyrics file
// (which the local-file side and Auto lyrics already read) ended in "No subtitle
// lines found". The overlay now reads LRC too, with multi-stamp lines and the
// [offset:] tag handled like the app's other LRC readers.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p }) => {
  const lrc = '[offset:+1000]\n[00:01.00]Pehli line\n[00:05.00][00:09.00]Doosri line\n';
  await p.evaluate(() => {
    if (typeof window.__vpSubTick314 !== 'function') throw new Error('subtitle overlay missing');
    window.__vpSubTick314(0, 100, 'abcdefghijk');
  });
  await p.locator('#subFile314').setInputFiles({ name: 'song.lrc', mimeType: 'text/plain', buffer: Buffer.from(lrc, 'utf8') });
  await p.waitForTimeout(400);
  const lines = await p.evaluate(() => {
    const out = [];
    window.__vpSubTick314(0.2, 100, 'abcdefghijk');
    out.push(document.getElementById('subOv314').textContent);
    window.__vpSubTick314(4.5, 100, 'abcdefghijk');
    out.push(document.getElementById('subOv314').textContent);
    window.__vpSubTick314(8.5, 100, 'abcdefghijk');
    out.push(document.getElementById('subOv314').textContent);
    return out;
  });
  assert.deepEqual(lines, ['Pehli line', 'Doosri line', 'Doosri line']);
  const accept = await p.evaluate(() => document.getElementById('subFile314').getAttribute('accept'));
  assert.ok(/\.lrc/.test(accept), accept);
  console.log('PASS own subtitle overlay reads .lrc with multi-stamp lines and offset');
}).catch(e => { console.error(e); process.exitCode = 1; });
