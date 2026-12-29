// A pin whose row no longer exists in the catalogue refused a real pin while showing nothing, and there was
// no row anywhere to unpin it from - a stored reference that only ever took away. Such a key is dropped
// when the palette builds its list, so the eight-pin cap counts what a person can see. A pin on a row that
// is merely hidden right now (simple mode, a setting, a filtered query) is kept: only the catalogue decides.
// And a pin on a key round 8402 handed to the row that replaced it now appears in the Pinned group, which
// had been reading the primary key only while the row glyph read both.
// Round 8404.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = (pins, simple) => p.evaluate(([pp, sm]) => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', simpleMode: !!sm }));
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-pal-pins.v1', JSON.stringify(pp));
  }, [pins, simple]);
  const openPal = async () => { await p.evaluate(() => { if (window.__vpPalette) window.__vpPalette.open(); }); await p.waitForTimeout(350); };
  const closePal = async () => { await p.evaluate(() => { if (window.__vpPalette) window.__vpPalette.close(); }); await p.waitForTimeout(200); };
  const pinnedRows = () => p.evaluate(() => {
    const g = [...document.querySelectorAll('#vpPalList [role="group"]')].find((x) => x.getAttribute('aria-label') === 'Pinned');
    return g ? [...g.querySelectorAll('.vp-pal-item')].map((d) => (d.getAttribute('aria-label') || d.textContent || '').replace(/[☆📌]/g, '').replace(/ - Pinned$/, '').trim()) : [];
  });
  const stored = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-pal-pins.v1') || '[]'));

  // Six pins pointing at nothing, two real ones.
  await seed(['feat:#gone1', 'feat:#gone2', 'feat:#gone3', 'feat:#gone4', 'feat:#gone5', 'feat:#gone6', 'act:themeBtn', 'act:langBtn'], false);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(700);
  await openPal();
  let rows = await pinnedRows();
  assert.deepEqual(rows, ['Change theme', 'Switch language'], 'the two real pins are the rows shown (' + JSON.stringify(rows) + ')');
  let pins = await stored();
  assert.deepEqual(pins, ['act:themeBtn', 'act:langBtn'], 'and the six keys that resolve to no row are gone (' + JSON.stringify(pins) + ')');

  // With the ghosts gone the cap counts what is shown: a third pin is accepted.
  await p.fill('#vpPalIn', 'Back to top');
  await p.waitForTimeout(300);
  await p.keyboard.press('Shift+Enter');
  await p.waitForTimeout(500);
  pins = await stored();
  assert.equal(pins.length, 3, 'a third pin is accepted once the ghosts are gone (' + JSON.stringify(pins) + ')');
  // Round 9107 gave the row a key that names the control that exists: the old act:backTop pointed at no element on the
 // page, which is the very defect this test was written for, so the stored key is act:toTop now.
 assert.ok(pins.indexOf('act:toTop') >= 0, 'and it is the row that was pinned (' + JSON.stringify(pins) + ')');
  await closePal();

  // A pin on a key 8402 handed to the row that replaced it shows in the Pinned group.
  await p.evaluate(() => { localStorage.setItem('vp-pal-pins.v1', JSON.stringify(['feat:#pvVolBtn'])); });
  await openPal();
  rows = await pinnedRows();
  assert.deepEqual(rows, ['Per-video volume: off'], 'the inherited-key pin is in the Pinned group (' + JSON.stringify(rows) + ')');
  await closePal();

  // A pin on a row that exists but is hidden right now is kept, and comes back when the mode changes.
  await seed(['feat:#pcSaved509'], true);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(700);
  await openPal();
  rows = await pinnedRows();
  // Round 8992 changed this half: a pin the mode hides is still listed in the Pinned group, with the
  // line saying the mode is why it is not in the list below. A pin a person cannot see is a setting they
  // cannot undo, so dropping it from the group silently was the same defect this round is about.
  assert.deepEqual(rows, ['Saved cues for this file'], 'in simple mode the pin is still listed under Pinned (' + JSON.stringify(rows) + ')');
  assert.equal(await p.evaluate(() => {
    const caps = [...document.querySelectorAll('#vpPalList .vp-pal-grp')];
    const cap = caps.find((g) => (g.firstChild ? g.firstChild.textContent.trim() : '') === 'Pinned');
    const sub = cap && cap.querySelector('.vp-pal-grpsub');
    return sub ? sub.textContent.trim() : '';
  }), 'Simple mode hides this - the pin is kept.', 'and the group says why the row is not in the list below');
  pins = await stored();
  assert.deepEqual(pins, ['feat:#pcSaved509'], 'but the pin is kept, not eaten (' + JSON.stringify(pins) + ')');
  await closePal();
  await p.evaluate(() => {
    const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    prefs.simpleMode = false;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(700);
  await openPal();
  rows = await pinnedRows();
  assert.equal(rows.length, 1, 'out of simple mode the pin is back (' + JSON.stringify(rows) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS pins that point at nothing are dropped, pins whose row is only hidden are kept');
});
