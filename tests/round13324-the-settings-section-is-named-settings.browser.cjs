// GUARD-BUDGET: 70 s - measured 20 s alone on 2026-12-22. Raised to 70 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// Round 13324 (w6): the section that holds the settings is named for the settings.
//
// The section that holds 32 settings rows and 9 accessibility rows was headed "Help and FAQ", and it starts collapsed, so
// a person looking for Snowfall had to guess that it lived under Help. It is now "Settings and help". The guard asserts
// the heading and the toggle's accessible name - the name a screen reader reads - both say settings, that the section
// still opens onto its rows, and that the old name is gone from both.
// Run: NODE_PATH=/tmp/vp6/node_modules node tests/round13324-the-settings-section-is-named-settings.browser.cjs
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(800);
  const look = () => p.evaluate(() => {
    const h = document.getElementById('helpHeading');
    const t = document.querySelector('#help .sec-toggle');
    const body = document.getElementById('help-body');
    const snow = document.getElementById('snowChk');
    const row = snow ? snow.closest('label') : null;
    const r = row ? row.getBoundingClientRect() : { height: 0 };
    return {
      heading: h ? (h.textContent || '').trim() : null,
      toggleLabel: t ? t.getAttribute('aria-label') : null,
      controls: t ? t.getAttribute('aria-controls') : null,
      expanded: t ? t.getAttribute('aria-expanded') : null,
      bodyHidden: body ? body.hidden : null,
      rowHeight: Math.round(r.height),
    };
  });

  let s = await look();
  assert.equal(s.heading, 'Settings and help', 'the section is not headed for its settings: ' + s.heading);
  assert.equal(s.toggleLabel, 'Expand: Settings and help', 'the toggle does not name the settings to a screen reader: ' + s.toggleLabel);
  assert.equal(s.controls, 'help-body', 'the toggle does not name the panel it opens: ' + s.controls);
  assert.equal(s.expanded, 'false', 'the section does not start collapsed: ' + s.expanded);
  assert.equal(s.bodyHidden, true, 'the section body is open before anyone opens it');
  assert.ok(!/Help and FAQ/.test(s.heading || ''), 'the old name is still in the heading: ' + s.heading);
  assert.ok(!/Help and FAQ/.test(s.toggleLabel || ''), 'the old name is still in the toggle: ' + s.toggleLabel);

  // The tips card's "Don't show again" sends the person to the section by name, so the toast has to use the new one.
  const tipOff = p.locator('#tipOffBtn');
  assert.equal(await tipOff.count(), 1, 'the tips card is not on screen to turn off');
  await tipOff.click();
  await p.waitForFunction(() => /Tips turned off/.test(((document.getElementById('vpToast') || {}).textContent) || ''), null, { timeout: 5000 });
  const toast = (await p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim()));
  assert.match(toast, /Settings and help/, 'the tips toast does not name the section: ' + toast);
  assert.ok(!/Help and FAQ/.test(toast), 'the tips toast still names the old section: ' + toast);

  await p.click('#help .sec-toggle');
  await p.waitForTimeout(600);
  s = await look();
  assert.equal(s.bodyHidden, false, 'the section did not open on a press');
  assert.equal(s.expanded, 'true', 'the toggle does not report itself open: ' + s.expanded);
  assert.equal(s.toggleLabel, 'Collapse: Settings and help', 'the open toggle does not name the settings: ' + s.toggleLabel);
  assert.ok(s.rowHeight > 0, 'the settings rows are not reachable inside the section: ' + s.rowHeight);

  console.log('Round 13324: the settings section is named for the settings, for the eye and for the screen reader');
});
