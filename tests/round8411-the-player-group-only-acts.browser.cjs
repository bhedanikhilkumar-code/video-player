// The Player group mixed two kinds of row with nothing to tell them apart: "Exit at end" and "Per-video
// volume" changed the setting on the spot, while "Night volume" and "Fade in" only took you to the
// control. Every other group is one kind - Actions act, Sections and Features find - so the two finders
// now live with the finders, where the group's own behaviour is the signal.
// Round 8411.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); localStorage.removeItem('vp-pal-pins.v1'); });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(700);
  await p.locator('#palBtn').click();
  await p.locator('#vpPalIn').waitFor({ state: 'visible' });
  await p.waitForTimeout(300);

  const groups = () => p.evaluate(() => {
    const out = {};
    [...document.querySelectorAll('#vpPalList [role="group"]')].forEach((g) => {
      out[g.getAttribute('aria-label')] = [...g.querySelectorAll('.vp-pal-item')]
        .map((d) => (d.getAttribute('aria-label') || d.textContent || '').replace(/[☆📌]/g, '').replace(/ - Pinned$/, '').trim());
    });
    return out;
  });

  // 1. The Player group is now only rows that change something.
  const g = await groups();
  assert.deepEqual(g['Player'], ['Exit at end: off', 'Per-video volume: off'],
    'the Player group holds the two rows that act, and only those (' + JSON.stringify(g['Player']) + ')');
  assert.ok(g['Features'].indexOf('Night volume') >= 0, 'Night volume is listed with the finders (' + g['Features'].indexOf('Night volume') + ')');
  assert.ok(g['Features'].indexOf('Fade in') >= 0, 'Fade in is listed with the finders (' + g['Features'].indexOf('Fade in') + ')');

  // 2. Every row in the Player group changes something when it is picked, and moves nothing.
  const pick = async (label) => {
    await p.evaluate(() => { if (window.__vpPalette) window.__vpPalette.open(); });
    await p.waitForTimeout(200);
    await p.fill('#vpPalIn', label);
    await p.waitForTimeout(320);
    const before = await p.evaluate(() => ({ y: Math.round(window.scrollY), prefs: localStorage.getItem('vp-prefs.v1') || '' }));
    await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) t.textContent = ''; });
    await p.keyboard.press('Enter');
    await p.waitForTimeout(450);
    const after = await p.evaluate(() => ({ y: Math.round(window.scrollY), prefs: localStorage.getItem('vp-prefs.v1') || '', toast: (document.getElementById('vpToast') || {}).textContent || '' }));
    await p.evaluate(() => { if (window.__vpPalette) window.__vpPalette.close(); });
    await p.waitForTimeout(150);
    return { dy: after.y - before.y, changed: after.prefs !== before.prefs, toast: after.toast };
  };
  for (const label of g['Player']) {
    const r = await pick(label);
    assert.ok(r.changed, '"' + label + '" changes the setting it names (' + JSON.stringify(r) + ')');
    assert.equal(r.dy, 0, '"' + label + '" does not move the page (' + r.dy + ')');
  }

  // 3. The two finders still do their job: they explain themselves on a cold page, and they never change a
  //    setting, because finding is all they do.
  for (const label of ['Night volume', 'Fade in']) {
    const r = await pick(label);
    assert.equal(r.changed, false, '"' + label + '" changes no setting (' + JSON.stringify(r) + ')');
    assert.ok(r.dy !== 0 || r.toast.trim().length > 0, '"' + label + '" either takes you there or says why it cannot (' + JSON.stringify(r) + ')');
  }

  assert.deepEqual(errors, []);
  console.log('PASS the Player group holds only rows that act, and the two finders live with the finders');
}).catch((e) => { console.error(e); process.exitCode = 1; });
