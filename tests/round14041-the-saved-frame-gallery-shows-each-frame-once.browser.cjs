// GUARD-BUDGET: 80 s - one boot, one local file, three frames added one at a time, then one deleted.
// Round 14041 (lane 13): the saved-frame gallery shows each frame once.
//
// Measured on the tip: the store held one row and the grid held two thumbnails; two rows, four; three rows, six. The grid is
// painted by a render that emptied it BEFORE reading the store, so a change - which announces itself and makes the gallery paint
// again - left two paints in flight and each appended the whole list. The guard reads the store and the grid together, so a fix
// that only hides the duplicates cannot pass: the two numbers must agree after every step.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const read = () => p.evaluate(async () => {
    const rows = await new Promise((res) => {
      const r = indexedDB.open('vp-frames.v1', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('frames', { keyPath: 'id', autoIncrement: true }); };
      r.onsuccess = () => { const db = r.result; try { const t = db.transaction('frames', 'readonly'), g = t.objectStore('frames').getAll(); t.oncomplete = () => { res(g.result || []); }; t.onerror = () => res([]); } catch (e) { res([]); } };
      r.onerror = () => res([]);
    });
    const g = document.getElementById('lpGalGrid285');
    const thumbs = g ? g.querySelectorAll('button') : [];
    return { store: rows.length, ids: rows.map((x) => x.id), thumbs: thumbs.length,
      labels: Array.prototype.map.call(thumbs, (b) => (b.getAttribute('aria-label') || '').replace(/^Open saved frame /, '').split(',')[0]) };
  });
  const add = async () => { await p.evaluate(() => document.getElementById('lpGalAdd285').click()); await p.waitForTimeout(1000); };

  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.videoWidth > 0; },null,  { timeout: 20000 });
  await p.waitForTimeout(800);
  await p.evaluate(async () => { const v = document.getElementById('lpVideo'); try { await v.play(); } catch (e) {} });
  await p.waitForTimeout(1000);
  await p.evaluate(() => { const d = document.getElementById('lpGal285'); if (d) d.open = true; });
  await p.waitForTimeout(400);
  const zero = await read();

  await add();
  const one = await read();
  await add();
  const two = await read();
  await add();
  const three = await read();

  await p.evaluate(() => { const b = document.querySelector('#lpGalGrid285 button'); if (b) b.click(); });
  await p.waitForTimeout(600);
  await p.evaluate(() => document.getElementById('lpGalDel285').click());
  await p.waitForTimeout(1000);
  const afterDelete = await read();

  console.log('zero ' + JSON.stringify(zero) + '\none ' + JSON.stringify(one) + '\ntwo ' + JSON.stringify(two) +
              '\nthree ' + JSON.stringify(three) + '\nafter delete ' + JSON.stringify(afterDelete));

  assert.equal(zero.thumbs, 0, 'an empty gallery has no thumbnails: ' + JSON.stringify(zero));
  assert.equal(one.thumbs, one.store, 'one saved frame is one thumbnail, not two: ' + JSON.stringify(one));
  assert.equal(two.thumbs, two.store, 'two saved frames are two thumbnails: ' + JSON.stringify(two));
  assert.equal(three.thumbs, three.store, 'three saved frames are three thumbnails: ' + JSON.stringify(three));
  // The label is the thumbnail's position in the grid, so one thumbnail per position is what "each frame once" looks like from
  // outside: a duplicate paint reads ['1','2','3','1','2','3'] on the tip and ['1','2','1'] after a delete.
  assert.deepEqual(three.labels, ['1', '2', '3'], 'and each of the three positions appears once: ' + JSON.stringify(three.labels));
  assert.equal(afterDelete.store, 2, 'the delete removed one frame: ' + JSON.stringify(afterDelete));
  assert.equal(afterDelete.thumbs, 2, 'and the grid followed it: ' + JSON.stringify(afterDelete));
  assert.deepEqual(errors, []);
}).catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
