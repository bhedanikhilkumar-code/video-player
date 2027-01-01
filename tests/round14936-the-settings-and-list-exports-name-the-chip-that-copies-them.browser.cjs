// Round 14936 (w31): the settings and single-list exports say what they can know, and carry a chip that copies that file.
//
// Measured on the base at 390x844: Export settings, without lists wrote "Settings saved (no lists). ..." and Export
// <list> wrote "200 videos saved - ...". Both sentences are written as soon as the anchor click does not throw, so a
// browser that silently blocks the download (no throw, no file - the way Chrome refuses repeated automatic downloads)
// leaves the claim standing over an empty downloads folder. This is the same false claim round 14498 removed from the
// full backup; these two paths still had it.
//
// The guard pins facts, not wording: the line names the chip, the chip is on screen with that label, the clipboard holds
// exactly the bytes of the file the export made, and a swallowed click leaves no "saved" claim behind.
// GUARD-BUDGET: 120 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const ROWS = (n, pre) => Array.from({ length: n }, (_, i) => ({
  id: pre + String(i).padStart(10, '0'), title: 'Row ' + i + ' title', ts: 1 + i,
}));

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    await p.waitForTimeout(1200);
    await p.evaluate((lib) => {
      localStorage.clear();
      localStorage.setItem('vp-library.v1', JSON.stringify(lib));
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.lang = 'en';
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    }, { queue: ROWS(20, 'q'), favs: ROWS(200, 'f'), later: ROWS(5, 'l'), hist: [], qcur: 0 });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1500);
    try { await p.context().grantPermissions(['clipboard-read', 'clipboard-write']); } catch (e) {}

    const errors = [];
    p.on('pageerror', (e) => errors.push(String((e && e.message) || e)));

    const card = () => p.evaluate(() => {
      const el = document.getElementById('libBackupMsg');
      return el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '[missing]';
    });
    const clearCard = () => p.evaluate(() => { const el = document.getElementById('libBackupMsg'); if (el) el.textContent = ''; });
    const chip = (id) => p.evaluate((i) => {
      const b = document.getElementById(i);
      if (!b) return { missing: true };
      const r = b.getBoundingClientRect();
      return { label: (b.textContent || '').trim(), shown: r.width > 0 && r.height > 0 && !b.hidden };
    }, id);
    const clip = () => p.evaluate(() => navigator.clipboard.readText().catch(() => ''));

    // 1. The settings export: a file lands, the card names Copy settings and claims no save, and the chip is on screen.
    let wait = p.waitForEvent('download', { timeout: 8000 }).catch(() => null);
    await clearCard();
    await p.evaluate(() => { document.getElementById('libExpSet289').click(); });
    const setDl = await wait;
    assert.ok(setDl, 'the settings export starts a download');
    const setCard = await card();
    assert.match(setCard, /^Settings download started \(no lists\)/, 'the settings card says the download started: ' + JSON.stringify(setCard));
    assert.match(setCard, /Copy settings/, 'the settings card names Copy settings: ' + JSON.stringify(setCard));
    assert.doesNotMatch(setCard, /\bsaved\b/i, 'the settings card claims no save it cannot see: ' + JSON.stringify(setCard));
    const setChip = await chip('libCopySet14936');
    assert.equal(setChip.shown, true, 'the Copy settings chip is on screen: ' + JSON.stringify(setChip));
    assert.equal(setChip.label, 'Copy settings', 'the chip carries the label the card names: ' + JSON.stringify(setChip));

    // 2. That chip carries exactly the file the export made.
    const setFile = fs.readFileSync(await setDl.path(), 'utf8');
    await p.evaluate(() => { document.getElementById('libCopySet14936').click(); });
    await p.waitForTimeout(600);
    const setClip = await clip();
    assert.ok(setClip.length > 100, 'Copy settings puts the settings file on the clipboard: ' + String(setClip).slice(0, 60));
    assert.equal(setClip, setFile, 'the clipboard holds exactly the bytes of the settings file the export made');
    const setParsed = JSON.parse(setClip);
    assert.deepEqual(Object.keys(setParsed).sort(), ['app', 'exportedAt', 'settings', 'version'], 'the copied settings file carries the same shape');
    assert.ok(Object.keys(setParsed.settings || {}).length > 0, 'the copied settings file carries settings');

    // 3. The one-list export: same standard, with Copy list and the list's own file.
    await p.evaluate(() => {
      const sel = document.getElementById('libExpOneSel324');
      sel.value = 'favs';
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    });
    wait = p.waitForEvent('download', { timeout: 8000 }).catch(() => null);
    await clearCard();
    await p.evaluate(() => { document.getElementById('libExpOne324').click(); });
    const listDl = await wait;
    assert.ok(listDl, 'the one-list export starts a download');
    const listCard = await card();
    assert.match(listCard, /^200 videos download started/, 'the list card says the download started: ' + JSON.stringify(listCard));
    assert.match(listCard, /Copy list/, 'the list card names Copy list: ' + JSON.stringify(listCard));
    assert.doesNotMatch(listCard, /\bsaved\b/i, 'the list card claims no save it cannot see: ' + JSON.stringify(listCard));
    const listChip = await chip('libCopyOne14936');
    assert.equal(listChip.shown, true, 'the Copy list chip is on screen: ' + JSON.stringify(listChip));
    assert.equal(listChip.label, 'Copy list', 'the chip carries the label the card names: ' + JSON.stringify(listChip));
    const listFile = fs.readFileSync(await listDl.path(), 'utf8');
    await p.evaluate(() => { document.getElementById('libCopyOne14936').click(); });
    await p.waitForTimeout(600);
    const listClip = await clip();
    assert.equal(listClip, listFile, 'the clipboard holds exactly the bytes of the list file the export made');
    const listParsed = JSON.parse(listClip);
    assert.equal((listParsed.favourites || []).length, 200, 'the copied list file carries the 200 favourites the card counted');

    // 4. A swallowed click: no throw, no download. No saved claim, and the route is still named on both paths.
    await p.evaluate(() => {
      window.__vpSwallow = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () { /* a browser that silently blocks the download */ };
    });
    let leaked = false;
    const swallowed = (id) => p.evaluate((i) => { document.getElementById('libBackupMsg').textContent = ''; document.getElementById(i).click(); }, id);
    let sw = p.waitForEvent('download', { timeout: 2500 }).then(() => { leaked = true; }).catch(() => {});
    await swallowed('libExpSet289');
    await sw;
    const setBlocked = await card();
    sw = p.waitForEvent('download', { timeout: 2500 }).then(() => { leaked = true; }).catch(() => {});
    await swallowed('libExpOne324');
    await sw;
    const listBlocked = await card();
    await p.evaluate(() => { HTMLAnchorElement.prototype.click = window.__vpSwallow; });

    assert.equal(leaked, false, 'the stubbed click starts no download');
    assert.doesNotMatch(setBlocked, /\bsaved\b/i, 'a swallowed settings export leaves no saved claim: ' + JSON.stringify(setBlocked));
    assert.match(setBlocked, /Copy settings/, 'a swallowed settings export still names the route: ' + JSON.stringify(setBlocked));
    assert.doesNotMatch(listBlocked, /\bsaved\b/i, 'a swallowed list export leaves no saved claim: ' + JSON.stringify(listBlocked));
    assert.match(listBlocked, /Copy list/, 'a swallowed list export still names the route: ' + JSON.stringify(listBlocked));
    assert.equal(errors.length, 0, 'no page errors on any path: ' + errors.join(' | '));

    console.log('PASS export-chips: settings card ' + JSON.stringify(setCard) + '; list card ' + JSON.stringify(listCard) +
      '; clipboard matched both files byte for byte (settings ' + setFile.length + ' bytes, list ' + listFile.length +
      ' bytes, ' + (listParsed.favourites || []).length + ' favourites); swallowed cards ' + JSON.stringify(setBlocked) +
      ' / ' + JSON.stringify(listBlocked));
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
