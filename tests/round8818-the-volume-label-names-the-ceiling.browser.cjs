// Round 8818 (w6): the volume label names the ceiling that caps it.
//
// The slider keeps the level the person chose and the ceiling caps only the sound - that is deliberate, and the code
// says so next to the night cap. What the label said was "90%" while the player was sent 50, with no hint why. The
// night cap already names itself in the label; the ceiling, the one cap that can be on all day, did not.
//
// Measured on 2026-12-16 through the repo's fake player, three states, the label read off the page and the volume read
// off the command the app sent:
//   volume 90, no ceiling        label "90%",  setVolume 90   (consistent)
//   volume 90, ceiling 50        label "90%",  setVolume 50   (the label claims a level the app does not play at)
//   volume 90, ceiling 85        label "90%",  setVolume 85   (the same)
const assert = require('node:assert/strict');
const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await fake.install(p);
  await p.evaluate(() => {
    const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    pr.volume = 90; pr.volCeil = 50; pr.nightVol = 0;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
  });
  await boot();
  await p.evaluate(() => {
    const i = document.getElementById('linkInput');
    i.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('loadBtn').click();
  });
  await p.waitForTimeout(3000);

  const cmds = await fake.commands(p);
  const sent = cmds.filter((c) => c.func === 'setVolume').map((c) => c.args[0]);
  assert.ok(sent.includes(50), 'the ceiling caps the sound the player is asked for: ' + JSON.stringify(sent));

  const label = await p.evaluate(() => document.getElementById('volLabel').textContent);
  assert.ok(/50%/.test(label), 'the label shows the level the app actually plays at: ' + label);
  assert.ok(/ceiling/i.test(label), 'the label names the ceiling that capped it: ' + label);

  assert.deepEqual(errors, []);
}).catch((e) => { console.error(e); process.exitCode = 1; });
