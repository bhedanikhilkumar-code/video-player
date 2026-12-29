/* Round 8129 (w2): the offline shelf could only be emptied one copy at a time, each behind its own
   confirm, so a shelf at its own limit of 20 files took twenty confirms to do one thing. The frame
   gallery beside it has always had a Clear; the shelf never did.
   Three conditions the round had to meet, and what each one is for:
   1. One confirm that says how many and how much. "Are you sure?" gives a person nothing to be sure
      about; "Remove all 2 offline copies (2.0 MB)?" tells them what they are about to lose. Both
      numbers are already known to the card.
   2. The shelf is the only place that deletes these bytes. The storage card points here and stays a
      pointer - a second path to the same data would leave a person working out which is authoritative.
   3. The storage line has to move afterwards. Round 8127 taught that line to count these bytes, so a
      clear-all that leaves "2.2 MB" on the card would be that defect wearing a new hat.
   The test drives the real path - two files through the shelf's own picker, then the button - and
   asserts all three. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);

  const readSize = () => p.evaluate(async () => {
    (window.__relang || []).forEach((f) => { try { f(); } catch (e) {} });
    await new Promise((r) => setTimeout(r, 1200));
    const text = document.getElementById('dataSize').textContent;
    return [...text.matchAll(/([\d.]+)\s*(KB|MB)/g)].map((m) => Number(m[1]) * (m[2] === 'MB' ? 1048576 : 1024)).reduce((a, b) => a + b, 0);
  });

  const empty = await readSize();

  // Two megabytes through the shelf's own picker, the way a person saves a file.
  await p.evaluate(() => {
    const mk = (name) => new File([new Uint8Array(1024 * 1024)], name, { type: 'video/mp4', lastModified: 1700000000000 });
    const input = document.getElementById('offlineFiles432');
    Object.defineProperty(input, 'files', { value: [mk('one.mp4'), mk('two.mp4')], configurable: true });
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await p.waitForFunction(() => document.querySelectorAll('.offline-row432').length === 2, null, { timeout: 15000 });
  const loaded = await readSize();
  assert.ok(loaded > empty + 1000000, 'the two saved copies are on the device: ' + loaded + ' bytes reported');

  // The button exists, says what it does, and asks once - naming the count and the size.
  const button = await p.evaluate(() => {
    const b = document.getElementById('offlineClearAll8129');
    return b ? { hidden: b.hidden, text: b.textContent, label: b.getAttribute('aria-label') } : null;
  });
  assert.ok(button, 'the shelf offers a clear-all');
  assert.equal(button.hidden, false, 'it shows while there are copies on the shelf');
  assert.match(button.text, /Remove all offline copies/, 'it says what it does: ' + button.text);

  const asked = await p.evaluate(async () => {
    window.__asked8129 = null;
    window.vpConfirm = (msg) => { window.__asked8129 = msg; return Promise.resolve(true); };
    document.getElementById('offlineClearAll8129').click();
    for (let i = 0; i < 60; i++) {
      await new Promise((r) => setTimeout(r, 200));
      if (document.querySelectorAll('.offline-row432').length === 0) break;
    }
    return { msg: window.__asked8129, rows: document.querySelectorAll('.offline-row432').length };
  });
  assert.match(String(asked.msg), /Remove all 2 offline copies \(2\.0 MB\)/, 'one confirm, naming the count and the size: ' + asked.msg);
  assert.equal(asked.rows, 0, 'every copy is gone from the shelf: ' + asked.rows + ' left');

  const after = await readSize();
  assert.ok(after < loaded - 1000000, 'the storage line moved when the copies were removed: ' + loaded + ' -> ' + after);

  // And the storage card is still a pointer, not a second delete path.
  const pointer = await p.evaluate(() => {
    const where = document.getElementById('dataWhere8128');
    const card = document.getElementById('storageCard298');
    return { text: where ? where.textContent : '', tag: where ? where.tagName.toLowerCase() : '', buttons: card ? [...card.querySelectorAll('button')].map((b) => (b.getAttribute('aria-label') || b.textContent || '').trim()) : [] };
  });
  assert.equal(pointer.tag, 'p', 'the storage card still only points at the shelf');
  for (const label of pointer.buttons) assert.ok(/^Clear|^Tap again to clear/.test(label), 'the storage card gained a delete path: ' + label);

  assert.deepEqual(errors, []);
  console.log('PASS the shelf clears every copy at once: "' + asked.msg + '", storage line ' + loaded + ' -> ' + after + ' bytes, and the storage card still only points here');
}).catch((e) => { console.error(e); process.exitCode = 1; });
