// Round 9183: the "Announce choices to a screen reader" box controls the announcement.
//
// The single-switch card saves that box into prefs.switchSpeak431, and nothing read the value: the live
// region was written on every paint whether the box was ticked or not. Ticking it changed nothing and
// unticking it changed nothing, so a person who turned the announcements off went on hearing them.
//
// The chosen action is announced only while the box is ticked now. The status line keeps its own
// role="status", so starting, pausing and stopping scanning are still spoken, and the box starts ticked
// so a person who never touched it hears exactly what they heard before.
const assert = require('node:assert/strict');

const live = (p) => p.evaluate(() => document.getElementById('switchLive431').textContent.trim());
const choose = async (p) => { await p.locator('#switchChoose431').click(); await p.waitForTimeout(250); };

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.pause(); v.currentTime = 1; });
  await p.locator('#switchCard431 > summary').click();
  await p.waitForTimeout(300);
  const startsTicked = await p.evaluate(() => document.getElementById('switchSpeak431').checked);

  // Off: nothing is announced, whatever the box started as.
  await p.evaluate(() => { const b = document.getElementById('switchSpeak431'); if (b.checked) b.click(); });
  await p.waitForTimeout(200);
  assert.equal(await p.evaluate(() => document.getElementById('switchSpeak431').checked), false, 'the box is off');
  await p.locator('#switchStart431').click();
  await p.waitForTimeout(200);
  await choose(p);
  assert.equal(await live(p), '', 'nothing is announced once the box is off');

  // The status line is not the announcement and keeps working with the box off.
  await p.locator('#switchStop431').click();
  await p.waitForTimeout(250);
  const status = await p.evaluate(() => document.getElementById('switchStatus431').textContent.trim());
  assert.ok(status.length > 0, 'the status line still speaks with the box off (' + status + ')');
  assert.equal(await live(p), '', 'stopping scanning announces nothing either while the box is off');

  // On: the chosen action is announced again.
  await p.evaluate(() => { const b = document.getElementById('switchSpeak431'); if (!b.checked) b.click(); });
  await p.waitForTimeout(200);
  await p.locator('#switchStart431').click();
  await p.waitForTimeout(200);
  await choose(p);
  const spoken = await live(p);
  assert.ok(/Action chosen/.test(spoken), 'a chosen action is announced with the box on (' + spoken + ')');

  assert.equal(startsTicked, true, 'a profile that never touched the box starts with it ticked');

  assert.deepEqual(errors, []);
  console.log('PASS the announce box controls the announcement');
}).catch((e) => { console.error(e); process.exitCode = 1; });
