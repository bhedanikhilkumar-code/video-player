// Round 9308: two faults, two sentences.
//
// Queue links answered an empty box and a box full of text with no link in it with the same sentence, "Paste one
// or more links first" - which tells the second person to do the thing they just did. The info button next to it
// already splits the same two faults. The empty box keeps its sentence; text that holds no link is told what a
// link has to look like, which is the one thing they can act on.
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
require('./round538-harness.cjs')(async ({ p, boot }) => {
  let n = 0;
  await p.route(API + '/**', route => {
    const req = route.request(), u = new URL(req.url()).pathname;
    let body = null; try { body = req.postDataJSON(); } catch (e) {}
    if (u === '/tasks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: (body && body.type === 'info' ? 'i' : 'd') + (++n) }) });
    if (u.startsWith('/tasks/')) { const id = u.split('/').pop(); return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', progress: 100, result: { title: 'Track ' + id, formats: [{ kind: 'video', url: '/files/' + id, label: 'video' }], items: [] }, file: '/files/' + id, name: 'track-' + id + '.mp3' }) }); }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await boot();
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  const err = () => p.evaluate(() => (document.getElementById('dlError') || {}).textContent || '');

  // 1. nothing typed: the sentence that was already right.
  await p.locator('#dlUrl').fill('');
  await p.locator('#dlQAllBtn').click();
  assert.match(await err(), /Paste one or more links first/, 'an empty box is told to paste links (' + await err() + ')');

  // 2. text with no link in it: a different fault, and it gets the sentence that names it.
  await p.locator('#dlUrl').fill('cat dog');
  await p.locator('#dlQAllBtn').click();
  const noLinks = await err();
  assert.doesNotMatch(noLinks, /Paste one or more links first/, 'text with no link is not told to paste a link (' + noLinks + ')');
  assert.match(noLinks, /No links in what you pasted/, 'it is told what is wrong (' + noLinks + ')');
  assert.match(noLinks, /https:\/\//, 'and what a link has to start with (' + noLinks + ')');

  // 3. a real link still queues, so the split did not close the door it guards.
  await p.locator('#dlUrl').fill('https://fixture.example/clip.mp4');
  await p.locator('#dlQAllBtn').click();
  await p.waitForTimeout(900);
  assert.equal(await p.evaluate(() => document.querySelectorAll('#dlQ .dl-q-item').length), 1, 'a real link still queues');
  console.log('PASS an empty box and text with no link are told apart, and a real link still queues');
}).catch(error => { console.error(error); process.exitCode = 1; });
