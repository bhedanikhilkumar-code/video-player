// Round 9424: the media queue's add line lumped two different reasons into one number - "Skipped duplicates or full
// queue: 10" - so a person adding a batch to a queue at 50 could not tell what to do next: clear the duplicates, or make
// room. The cap is counted and named on its own now, in the words the main queue already uses.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(700);
  await p.evaluate(() => { const o = document.getElementById('tourOverlay'); if (o) { try { o.hidePopover(); } catch (e) {} if (o.parentNode) o.remove(); } });
  // a media queue already at its 50 rows
  const filled = await p.evaluate(() => {
    const items = [];
    for (let i = 0; i < 50; i++) items.push({ url: 'https://example.com/q' + i + '.mp4', name: 'Q' + i });
    window.__vpMediaQueue349.replace(items);
    return window.__vpMediaQueue349.read().length;
  });
  assert.equal(filled, 50, 'the media queue is full: ' + filled);
  // three links that are neither duplicates nor readable are not the question here: three new links hit the cap
  // one click adds the one link in the box, so the line after it is about that one add
  await p.evaluate(() => {
    const inp = document.getElementById('lpLinkIn303'), add = document.getElementById('mediaQueueAdd347');
    inp.value = 'https://example.com/new1.mp4'; add.click();
  });
  await p.waitForTimeout(400);
  const line = await p.evaluate(() => (document.getElementById('mediaQueueMsg347') || {}).textContent || '');
  assert.match(line, /1 left out - the queue holds 50 videos\./, 'the line names the cap and how many it refused: ' + JSON.stringify(line));
  assert.match(line, /Skipped duplicates or full queue: 1/, 'the lumped count is still there for duplicates: ' + JSON.stringify(line));
  const n = await p.evaluate(() => window.__vpMediaQueue349.read().length);
  assert.equal(n, 50, 'nothing was added: ' + n);
  console.log('PASS the media queue names the cap apart from duplicates (' + line + ')');
}).catch(e => { console.error(e); process.exitCode = 1; });
