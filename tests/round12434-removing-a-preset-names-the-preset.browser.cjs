// Round 12434 (w16): the note after removing a custom EQ preset does not say which preset went.
//
// Removing one asks first and names it - "Remove this preset? Bass heavy" - and then the note that reports the result
// says only "Preset removed.". The row it came from is gone and the focus stays on the page, so the one person who
// cannot see the row disappear is told that something was removed and not what. The app names the thing in its other
// removal notes: "Playlist deleted: <name>", "Marked as watched: 2 videos - "<name>"".
//
// The remove path is a right-click on the preset chip (or a long press), so the test drives it with a contextmenu event
// on the chip rather than a click - a click sets the EQ to that preset instead.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.waitForTimeout(1200);
  await p.evaluate(() => {
    localStorage.setItem('vp-eqcust.v1', JSON.stringify([{ name: 'Bass heavy', b: 8, m: 2, t: 0 }, { name: 'Quiet night', b: -4, m: 0, t: -2 }]));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2000);
  await p.locator('#lpFile').setInputFiles(require('node:path').join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 30000 }).catch((e) => { throw new Error('round12434-removing-a-preset-names-the-preset: the video never reached readyState 2 within its timeout - the state this guard measures below is a video that is not ready, so a timeout here is the finding, not a slow box: ' + (e && e.message ? e.message : e)); });
  await p.waitForTimeout(600);

  const asked = await p.evaluate(() => {
    const sec = document.getElementById('lp');
    if (sec && window.vpExpandSection) { try { window.vpExpandSection('lp'); } catch (e) {} }
    window.__w = [];
    document.querySelectorAll('[role="status"],[role="alert"],[aria-live]').forEach((el) => {
      new MutationObserver(() => window.__w.push({ id: el.id || null, text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 110) })).observe(el, { childList: true, characterData: true, subtree: true });
    });
    const chip = [...document.querySelectorAll('#lpEqCustRow303 button')].find((b) => /Bass heavy/.test(b.textContent || ''));
    if (!chip) return 'the seeded preset is not in the row';
    chip.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    return 'asked';
  });
  assert.equal(asked, 'asked', 'the remove path can be reached: ' + asked);
  await p.waitForTimeout(400);

  const confirmText = await p.evaluate(() => (document.getElementById('vpAskMessage') || {}).textContent || '');
  assert.match(confirmText, /Bass heavy/, 'the question names the preset: ' + confirmText);

  const confirmed = await p.evaluate(() => {
    const msg = document.getElementById('vpAskMessage');
    const box = msg ? (msg.closest('dialog, [role="dialog"], .vp-ask, [aria-modal="true"]') || msg.parentElement.parentElement) : null;
    if (!box) return 'no ask box';
    const b = [...box.querySelectorAll('button')].find((x) => /^(delete|remove|yes|ok)$/i.test((x.textContent || '').trim()));
    if (!b) return 'no confirm button: ' + [...box.querySelectorAll('button')].map((x) => (x.textContent || '').trim()).join(' | ');
    b.click();
    return 'confirmed';
  });
  assert.equal(confirmed, 'confirmed', 'the removal is confirmed: ' + confirmed);
  await p.waitForTimeout(900);

  const all = await p.evaluate(() => (window.__w || []).map((w) => w.text));
  const said = all.filter((t) => /preset/i.test(t));
  assert.ok(said.length, 'the removal is announced at all: ' + JSON.stringify(all));
  assert.ok(said.some((t) => /Bass heavy/.test(t)), 'the note names the preset that went: ' + JSON.stringify(said));
  console.log('PASS removing a preset names it: ' + JSON.stringify(said));
});
