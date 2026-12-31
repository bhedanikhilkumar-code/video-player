// The finder explained a jump to a control that is missing or hidden, but not one to a control that is
// on screen and disabled: picking "Add current video to a playlist" scrolled to a greyed button and said
// nothing, so the person who chose the command had to work out why it refused them. The card already
// carried the reason ("No saved playlists yet"); the pick now says it.
//
// The walk below is the permanent guard. It reads every Features selector out of the page's own source,
// resolves each one in a cold page, and asserts that every target which is visible but disabled answers a
// pick with words. A row that lands on a disabled control in silence fails here, which is the only thing
// that stops the next one arriving the same way.
// Round 8406.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const htmlPath = process.env.VP_TEST_HTML || null;
const src = htmlPath ? fs.readFileSync(htmlPath, 'utf8') : require('./page-source.cjs')();
const feats = [];
{
  const start = src.indexOf('var FEATS');
  assert.ok(start > 0, 'the Features table is in the page this test runs against');
  const seg = src.slice(start, src.indexOf('\n    ];', start));
  const re = /\["((?:[^"\\]|\\.)*)",\s*"(?:[^"\\]|\\.)*",\s*"([^"]+)"\]/g;
  let m;
  while ((m = re.exec(seg))) feats.push([m[1], m[2]]);
}
assert.ok(feats.length > 1700, 'the walk covers the whole catalogue, not a truncated table (' + feats.length + ' rows)');

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })));
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(800);

  // Every row's target, read in the state a person meets on a cold page.
  const walk = await p.evaluate((list) => list.map(([label, sel]) => {
    let el = null;
    try { el = document.querySelector(sel); } catch (e) { return { label, sel, bad: true }; }
    if (!el) return { label, sel, exists: false };
    const vis = el.offsetParent !== null || (el.getClientRects && el.getClientRects().length > 0);
    return { label, sel, exists: true, vis, disabled: el.disabled === true || el.getAttribute('aria-disabled') === 'true' || !!el.closest('fieldset[disabled]') };
  }), feats);

  const visibleDisabled = walk.filter((r) => r.exists && r.vis && r.disabled);
  assert.ok(visibleDisabled.length >= 1, 'the walk finds the disabled target this round is about (' + visibleDisabled.length + ')');
  assert.ok(visibleDisabled.some((r) => r.sel === '#plAddCurBtn'),
    'and it is the playlist button (' + JSON.stringify(visibleDisabled.map((r) => r.sel)) + ')');

  // Every one of them must answer a pick with words.
  for (const row of visibleDisabled) {
    await p.evaluate(() => { if (window.__vpPalette) window.__vpPalette.open(); });
    await p.waitForTimeout(200);
    await p.fill('#vpPalIn', row.label);
    await p.waitForTimeout(350);
    const found = await p.evaluate(() => document.querySelectorAll('#vpPalList .vp-pal-item').length);
    assert.ok(found >= 1, 'the row is still offered: ' + row.label);
    // The startup toast can still be on screen, so clear the line before the pick and read what the
    // pick itself wrote. A pick that says nothing leaves it empty.
    await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) t.textContent = ''; });
    await p.keyboard.press('Enter');
    await p.waitForTimeout(400);
    const said = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
    assert.ok(said.trim().length > 0, 'picking "' + row.label + '" on a disabled control says why, not silence (' + JSON.stringify(said) + ')');
    await p.evaluate(() => { if (window.__vpPalette) window.__vpPalette.close(); });
    await p.waitForTimeout(150);
  }

  // The one case, in the words the card already uses.
  await p.evaluate(() => { if (window.__vpPalette) window.__vpPalette.open(); });
  await p.waitForTimeout(200);
  await p.fill('#vpPalIn', 'Add current video to a playlist');
  await p.waitForTimeout(350);
  await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) t.textContent = ''; });
  await p.keyboard.press('Enter');
  await p.waitForTimeout(400);
  const why = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.match(why, /saved playlist/i, 'the reason names the missing playlist (' + why + ')');
  assert.match(why, /No saved playlists yet/, 'and uses the card\'s own words rather than a new idea (' + why + ')');
  assert.doesNotMatch(why, /shows up only when it can be used/,
    'it does not claim the control is not showing when it is on screen (' + why + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a jump to a visible but disabled control says why, and the walk guards every Features row');
}).catch((e) => { console.error(e); process.exitCode = 1; });
