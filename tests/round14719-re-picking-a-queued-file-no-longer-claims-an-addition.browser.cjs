// Round 14719 (w5): re-picking a queued file claimed an addition.
// The local queue identifies a file by name, size and lastModified. Picking the same file a second time left one row
// on screen, and the note beside it still read "Added 1 video" - a claim about an addition the list did not take.
// Measured on the previous build: same file twice gave "Added 1 video . nothing replaced" over a single row, and a
// pick of one queued file plus one new file said "Added 2 videos" over a list that grew by one.
// The note now names the file that was already there and counts only the rows the list actually gained.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, files, errors }) => {
  const enc = (f) => f.buffer.toString('base64');
  const addFiles = async (items) => {
    await p.evaluate(async (items) => {
      const inp = document.getElementById('lpFile');
      const dt = new DataTransfer();
      items.forEach((it) => {
        const bin = atob(it.b64);
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        dt.items.add(new File([arr], it.name, { type: 'video/mp4', lastModified: it.lm }));
      });
      inp.files = dt.files;
      inp.dispatchEvent(new Event('change', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 1800));
    }, items);
    return p.evaluate(() => {
      const t = document.querySelector('.vp-toast-text3391') || document.querySelector('[class*="toast-text"]');
      return t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
    });
  };
  const rows = () => p.evaluate(() => document.querySelectorAll('#lpQueue li').length);
  const a = { b64: enc(files[0]), name: 'Opening.mp4', lm: 1700000000000 };
  const b = { b64: enc(files[1]), name: 'Middle.mp4', lm: 1700000001000 };
  await p.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1400);

  await addFiles([a]);
  assert.equal(await rows(), 1, 'the first pick puts one row in the queue');

  const again = await addFiles([a]);
  assert.equal(await rows(), 1, 'picking the same file again leaves the queue at one row');
  assert.ok(!/^Added\b/.test(again), 'the note no longer claims an addition for a file the list already had (' + JSON.stringify(again) + ')');
  assert.ok(/already here/i.test(again), 'and it says the file was already there (' + JSON.stringify(again) + ')');

  const mixed = await addFiles([a, b]);
  assert.equal(await rows(), 2, 'a pick of one queued file and one new file adds exactly one row');
  assert.ok(/Added 1 video/.test(mixed), 'the note counts the one row the list gained (' + JSON.stringify(mixed) + ')');
  assert.ok(!/Added 2 videos/.test(mixed), 'not the two files that were picked (' + JSON.stringify(mixed) + ')');
  assert.ok(/already here/i.test(mixed), 'and it names the one that was already there (' + JSON.stringify(mixed) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS re-picking a queued file no longer claims an addition, and a mixed pick counts only what the list gained');
});
