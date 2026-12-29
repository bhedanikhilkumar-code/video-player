// Round 15554 (w14): the import preview names the practice loops it would bring back.
//
// Measured on the base at 390x844 with two remembered practice loops and nothing else in the device: Export backup carries
// settings["vp-lploops.v1"] with both rows, and importing that file on a fresh device opens the preview with
// "This backup file would add: Restore points +1." - the loops are not named, and a file carrying only loops opens no
// dialog at all, while the import then writes them.
//
// The guard exports a device that holds only two loops, imports that file on a cleared device, and pins: the preview names
// "Practice loops +2", confirming it writes both loops, and importing the same file again promises no loops.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const LOOPS = { 'myclip.mp4': { a: 1, b: 5 }, 'other-clip.webm': { a: 10, b: 20, n: 2 } };

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    await p.setViewportSize({ width: 390, height: 844 });
    // a device whose only content is two remembered practice loops
    await p.evaluate((loops) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-lploops.v1', JSON.stringify(loops));
    }, LOOPS);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1500);

    const [dl] = await Promise.all([
      p.waitForEvent('download', { timeout: 30000 }),
      p.evaluate(() => document.getElementById('libExport').click()),
    ]);
    const file = await dl.path();
    const backup = JSON.parse(fs.readFileSync(file, 'utf8'));
    const carried = backup.settings && backup.settings['vp-lploops.v1'];
    assert.ok(carried && Object.keys(carried).length === 2, '(a) the backup carries both practice loops: ' + JSON.stringify(carried));

    // a fresh device: no lists, no loops
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1200);

    await p.setInputFiles('#libImportFile', file);
    await p.waitForFunction(() => { const a = document.getElementById('vpAskMessage'); return !!(a && (a.textContent || '').trim()); }, null, { timeout: 15000 })
      .catch(() => {});
    const ask = await p.evaluate(() => { const a = document.getElementById('vpAskMessage'); return a ? (a.textContent || '').replace(/\s+/g, ' ').trim() : ''; });
    assert.match(ask, /Practice loops \+2/, '(a) the preview names the loops it would bring back: ' + JSON.stringify(ask));

    await p.locator('.vp-ask-card button', { hasText: /^Import$/ }).first().click({ timeout: 8000 });
    try { await p.waitForEvent('load', { timeout: 15000 }); } catch (e) {}
    await p.waitForTimeout(2000);
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 }).catch(() => {});
    await p.waitForTimeout(1200);
    const restored = await p.evaluate(() => localStorage.getItem('vp-lploops.v1'));
    let loopsBack = null; try { loopsBack = JSON.parse(restored || 'null'); } catch (e) {}
    assert.ok(loopsBack && Object.keys(loopsBack).length === 2, '(b) the two loops came back: ' + JSON.stringify(loopsBack));
    assert.equal(loopsBack['myclip.mp4'] && loopsBack['myclip.mp4'].a, 1, '(b) the first loop kept its start: ' + JSON.stringify(loopsBack));
    assert.equal(loopsBack['other-clip.webm'] && loopsBack['other-clip.webm'].b, 20, '(b) the second loop kept its end: ' + JSON.stringify(loopsBack));

    // the same file again: nothing to promise, and the card says so
    await p.setInputFiles('#libImportFile', file);
    // the card says "... Reloading to apply..." first and settles a moment later, so wait for the settled sentence
    await p.waitForFunction(() => { const m = document.getElementById('libBackupMsg'); const t = m ? (m.textContent || '').trim() : ''; return !!t && !/Reloading to apply/i.test(t); }, null, { timeout: 12000 }).catch(() => {});
    await p.waitForTimeout(800);
    const again = await p.evaluate(() => { const a = document.getElementById('vpAskMessage'); const m = document.getElementById('libBackupMsg');
      return { ask: a ? (a.textContent || '').replace(/\s+/g, ' ').trim() : '', msg: m ? (m.textContent || '').replace(/\s+/g, ' ').trim() : '' }; });
    assert.ok(!/Practice loops/.test(again.ask), '(c) a second import promises no loops it already holds: ' + JSON.stringify(again.ask));
    assert.match(again.msg, /Imported 0 queued, 0 favourites and 0 playlists/i, '(c) and says the file added no list rows: ' + JSON.stringify(again.msg));
    console.log('PASS loops-preview: ' + JSON.stringify({ ask: ask, loopsBack: loopsBack, again: again }));
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
