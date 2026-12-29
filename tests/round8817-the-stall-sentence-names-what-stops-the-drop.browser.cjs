// Round 8817 (w6): the stall sentence names the three states that stop the drop.
//
// The chip in Playback help reads "Reloads a video stuck on the buffer spinner for 20 seconds; if it stalls again, the
// quality drops one step and it tries once more." Measured on 2026-12-16 through the fake player with a buffering
// state on demand, two stalls of 26 seconds each in four states:
//
//   no lock, no saver, Auto      stall 1 reloads, stall 2 writes quality auto -> large and reloads   (the sentence holds)
//   Quality lock on at 720p      stall 1 reloads, stall 2 does nothing at all, no note               (the sentence is false)
//   Data saver on                stall 1 reloads, stall 2 does nothing at all, no note               (the sentence is false)
//   already at 240p              stall 1 reloads, stall 2 is silent - no drop, no note               (the sentence is false)
//
// The watchdog is right: prefs.qualityLock, prefs.dataSaver and the bottom of the ladder each make the drop the wrong
// thing to do. The sentence was wrong, because it promised a drop those three states refuse. This test pins the
// sentence to what the code does, in the words a person reads, through the page's own translation.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, open, errors }) => {
  await open();
  // The Playback help card is collapsed on load, and the chip row lives inside it.
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(400);

  const said = await p.evaluate(() => {
    const h = document.querySelector('#wdRow295 .hint');
    return h ? (h.textContent || '').replace(/\s+/g, ' ').trim() : null;
  });

  assert.ok(said, 'the stall chip is on the page with its hint: ' + said);
  assert.ok(/20 seconds/.test(said), 'the sentence still names the 20 seconds the reload waits: ' + said);

  // The reload is unconditional and the drop is not, so each state that refuses the drop has to be named.
  assert.ok(/Quality lock/.test(said), 'the sentence names Quality lock, which stops the drop: ' + said);
  assert.ok(/Data saver/.test(said), 'the sentence names Data saver, which stops the drop: ' + said);
  assert.ok(/240p/.test(said), 'the sentence names 240p, the bottom of the ladder, where there is no step left: ' + said);

  assert.deepEqual(errors, []);
}).catch((e) => { console.error(e); process.exitCode = 1; });
