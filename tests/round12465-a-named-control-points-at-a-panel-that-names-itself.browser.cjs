// Round 12465 (w16): 12454 made every control name the panel it opens. This is the other half. A named control pointing
// at a panel that carries no name of its own still leaves the person with an anonymous thing: they are told which control
// opened, and the panel arrives with nothing to call it. Measured on the tip before this round: 26 panels were named by a
// control and carried no name - nineteen workstation help and preview bodies, and seven section bodies whose toggle has
// no id of its own, so their name has to come from the section's heading.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

require('./round538-harness.cjs')(async ({ p }) => {
  await p.waitForTimeout(1800);
  const out = await p.evaluate(() => {
    const unnamed = [];
    let targets = 0;
    document.querySelectorAll('[aria-controls]').forEach((btn) => {
      (btn.getAttribute('aria-controls') || '').trim().split(/\s+/).forEach((id) => {
        if (!id) return;
        const panel = document.getElementById(id);
        if (!panel) return;
        targets++;
        const lab = panel.getAttribute('aria-labelledby');
        const named = (panel.getAttribute('aria-label') || '').trim() ||
          (lab && lab.split(/\s+/).every((x) => document.getElementById(x)));
        if (!named) unnamed.push({ panel: id, control: btn.id || (btn.className || '').toString().slice(0, 24) });
      });
    });
    return { targets, unnamed };
  });
  console.log('panels a control names: ' + out.targets + ', of those with no name of their own: ' + out.unnamed.length);
  for (const u of out.unnamed.slice(0, 40)) console.log('  ' + u.panel + ' (named by ' + u.control + ')');
  assert.equal(
    out.unnamed.length, 0,
    'a panel a control names carries a name of its own (' + out.unnamed.length + ' of ' + out.targets + ' do not)'
  );
});
