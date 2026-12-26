// The palette listed five names twice: Music mode, Sleep timer and Lyrics as a Sections row and a
// Features row, Per-video volume and Fade in as a Player row and a Features row. For the last two the
// rows did different things - the Player row toggled the setting, the Features row only scrolled to the
// control - so which row a person landed on decided whether they changed something or were shown where
// it lives. One row per name now: the row that acts wins, then a Features row, and a Sections row stands
// down, with the survivor carrying the dropped rows' search words and stable keys.
// Round 8402.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-pal-pins.v1', JSON.stringify(['feat:#pvVolBtn']));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(800);

  const openPal = async (q) => {
    await p.evaluate(() => { if (window.__vpPalette) window.__vpPalette.open(); });
    await p.waitForTimeout(250);
    await p.fill('#vpPalIn', q || '');
    await p.waitForTimeout(400);
    return p.evaluate(() => {
      const rows = [...document.querySelectorAll('#vpPalList [role="group"]')].map((g) => ({
        group: g.getAttribute('aria-label'),
        items: [...g.querySelectorAll('.vp-pal-item')].map((d) => ({
          label: (d.getAttribute('aria-label') || d.textContent || '').replace(/[☆📌]/g, '').replace(/ - Pinned$/, '').trim(),
          pinned: /Pinned$/.test(d.getAttribute('aria-label') || ''),
        })),
      }));
      return rows;
    });
  };
  const closePal = async () => { await p.evaluate(() => { if (window.__vpPalette) window.__vpPalette.close(); }); await p.waitForTimeout(200); };

  // 1. No name appears twice.
  const all = await openPal('');
  const seen = {};
  all.forEach((g) => g.items.forEach((it) => { (seen[it.label] = seen[it.label] || []).push(g.group); }));
  const dupes = Object.keys(seen).filter((l) => seen[l].length > 1);
  assert.deepEqual(dupes, [], 'no name is listed twice (' + JSON.stringify(dupes.map((l) => l + ' in ' + seen[l].join('+')) ) + ')');

  // 2. The acting row survives where a toggle and a jump shared a name.
  // Round 8404: a pin on a key the merge inherited now resolves, so the pinned row is lifted to the top
  // under Pinned and is no longer in its own group - which is where the group check below wants to look.
  // The pin comes off for this check and goes back on for check 4.
  await closePal();
  await p.evaluate(() => localStorage.removeItem('vp-pal-pins.v1'));
  const unpinned = await openPal('');
  const groupOf = (rows, label) => { for (const g of rows) if (g.items.some((i) => i.label === label)) return g.group; return null; };
  // Round 8407: the acting row now states the setting's state, so its label is "Per-video volume: off"
  // with the default prefs this test seeds.
  assert.equal(groupOf(unpinned, 'Per-video volume: off'), 'Player', 'Per-video volume keeps the row that toggles it (' + groupOf(unpinned, 'Per-video volume: off') + ')');
  // Round 8411: Fade in was a Player row that only took you to the control, so it now lives with the other
  // finders. It is still one row, and still the one that was kept when the two shared the name.
  assert.equal(groupOf(unpinned, 'Fade in'), 'Features', 'Fade in keeps its one row, among the finders (' + groupOf(unpinned, 'Fade in') + ')');
  assert.equal(groupOf(unpinned, 'Music mode'), 'Features', 'Music mode keeps the row that opens its control (' + groupOf(unpinned, 'Music mode') + ')');
  assert.equal(groupOf(unpinned, 'Sleep timer'), 'Features', 'Sleep timer keeps the row that opens its control (' + groupOf(unpinned, 'Sleep timer') + ')');
  assert.equal(groupOf(unpinned, 'Lyrics'), 'Features', 'Lyrics keeps the row that opens its control (' + groupOf(unpinned, 'Lyrics') + ')');
  await closePal();

  // 3. Every one of them is still found by the words that found it before the merge.
  for (const [q, label] of [['karaoke', 'Lyrics'], ['gentle', 'Fade in'], ['loud', 'Per-video volume: off'], ['auto stop', 'Sleep timer'], ['audio songs', 'Music mode']]) {
    const rows = await openPal(q);
    const flat = rows.reduce((a, g) => a.concat(g.items.map((i) => i.label)), []);
    assert.ok(flat.indexOf(label) >= 0, '"' + q + '" still finds ' + label + ' (' + JSON.stringify(flat.slice(0, 6)) + ')');
    await closePal();
  }

  // 4. A pin recorded against the key of the row that stood down still shows as pinned.
  await p.evaluate(() => localStorage.setItem('vp-pal-pins.v1', JSON.stringify(['feat:#pvVolBtn'])));
  const rows = await openPal('Per-video volume');
  const hit = rows.reduce((a, g) => a.concat(g.items.filter((i) => i.label === 'Per-video volume: off')), []);
  assert.equal(hit.length, 1, 'one Per-video volume row (' + JSON.stringify(hit) + ')');
  assert.ok(hit[0].pinned, 'and it is the pinned one, through the key it inherited (' + JSON.stringify(hit) + ')');
  await closePal();

  // 5. The survivor acts: picking it toggles the setting rather than only scrolling to it.
  await openPal('Per-video volume');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(700);
  const toast = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.match(toast, /Per-video volume on|Per-video volume off/, 'picking it toggles the setting (' + toast + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the palette lists one row per name, and the row that acts is the one kept');
});
