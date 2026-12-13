// Round 9409: the typed box can be found and is in What's new.
//
// The app names every feature twice: an entry in the feature finder, and a row in the ten-item What's new card. Round
// 9391 added a control to the subtitle timing row and did neither, so the only way to find "type the exact shift" was to
// already know it was there. This pins both registrations, and checks the finder's target id is real in the running page -
// an entry pointing at a missing id is the failure mode a static list cannot catch.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

  const finder = html.match(/\["Type the subtitle timing",\s*"[^"]*",\s*"#lpSubTypedIn"\]/);
  assert.ok(finder, 'the feature finder has an entry for the typed box, pointing at it');
  assert.match(html, /__vpWnew283\)\s*window\.__vpWnew283\("Type the subtitle timing", "#lpSubTypedIn"\)/, 'and What\'s new names it');

  // The target the finder jumps to must exist on the running page, or the entry leads nowhere.
  await p.setInputFiles('#lpFile', __dirname + '/round9218-thirty-seconds.mp4');
  await p.waitForTimeout(1400);
  const target = await p.evaluate(() => {
    const el = document.getElementById('lpSubTypedIn');
    if (!el) return { found: false };
    return { found: true, type: el.type, label: el.getAttribute('aria-label') || '', visible: !!el.offsetParent };
  });
  assert.ok(target.found, 'the id the finder points at is on the page');
  assert.equal(target.type, 'number', 'and it is the number box (' + target.type + ')');
  assert.ok(target.visible, 'and it is visible once a file is open, so jumping to it lands somewhere');

  console.log('Round 9409: finder entry and What\'s new row both point at #lpSubTypedIn, which exists (' + target.type + ', visible ' + target.visible + ')');
  process.exit(0);
});
