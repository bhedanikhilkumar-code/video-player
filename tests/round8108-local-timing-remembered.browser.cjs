/* Round 8108 (w2): round 6006 remembers a subtitle's timing per video file so a correction is not
   lost the moment the file is loaded again - but only for the <track> path, which a local file never
   has. A local file's correction lived in the tab's own store and died with the page, while the
   What's new card promises the timing is remembered per file. Measured on the tree before the fix:
   Opening.mp4 with a .srt shifted to +1.0 s, page reloaded, the same file picked and the same .srt
   loaded again - the readout was back at "0.0 s". */
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round445-harness.cjs')(async ({ p, files, origin }) => {
  const srt = '/tmp/round8108.srt';
  fs.writeFileSync(srt, '1\n00:00:00,000 --> 00:00:04,000\nFirst line\n');
  // The same file has to be the same file on both visits. setInputFiles stamps a new lastModified on
  // every call (round 6075's header says the same thing), so a test that picks through it twice is
  // picking two different files as far as the app is concerned - and the store is keyed by name, size
  // and that timestamp on purpose (round 8153: two videos sharing a name and size must not share a
  // correction). The file is therefore built inside the page with a fixed timestamp, which is what a
  // file on disk actually has.
  const bytes = [...files[0].buffer];
  const MTIME = 1700000000000;
  const boot = async () => {
    await p.goto(origin + '/?v=dQw4w9WgXcQ&cb=8108');
    await p.waitForFunction(() => window.__vpMainOk325 && !document.getElementById('controls').hidden);
    await p.evaluate(({ bytes, mtime }) => {
      const f = new File([new Uint8Array(bytes)], 'Opening.mp4', { type: 'video/mp4', lastModified: mtime });
      const dt = new DataTransfer();
      dt.items.add(f);
      const inp = document.getElementById('lpFile');
      inp.files = dt.files;
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    }, { bytes, mtime: MTIME });
    await p.waitForFunction(() => document.querySelector('#lpVideo').readyState >= 2);
    await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.muted = true; const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); });
    await p.waitForTimeout(700);
    await p.setInputFiles('#subFile314', srt);
    await p.waitForTimeout(1000);
  };
  const val = () => p.evaluate(() => document.getElementById('lpSubSyncVal').textContent.trim());

  await boot();
  await p.waitForFunction(() => {
    const b = document.getElementById('lpSubMinus05'), v = document.getElementById('lpSubSyncVal');
    if (!b || !v) return false;
    const before = v.textContent;
    b.click();
    const moved = v.textContent !== before;
    if (moved) document.getElementById('lpSubSyncReset').click();
    return moved;
  }, null, { timeout: 10000 });
  await p.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
  await p.keyboard.press('F7');
  await p.waitForTimeout(250);
  await p.keyboard.press('F7');
  await p.waitForTimeout(350);
  assert.equal(await val(), '+1.0 s', 'the first visit shifts the subtitles a second later');

  await boot();
  const stored = await p.evaluate(() => { try { return localStorage.getItem('vp-suboff314.v1'); } catch (e) { return '(threw)'; } });
  assert.ok(stored && stored !== '{}', 'the correction is kept on this device for the next visit: ' + JSON.stringify(stored));
  const shown = await p.evaluate(() => document.getElementById('lpSubSyncVal').textContent.trim());
  assert.equal(shown, '+1.0 s', 'and it comes back with the same file: ' + JSON.stringify(shown));

  console.log('Round 8108 local timing remembered: a local file keeps its subtitle correction across a reload');
});
