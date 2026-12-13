// Round 9381: Skip silence lands near the end of a pause instead of a whole jump past it.
//
// The hop was three seconds from wherever the tick landed, so the three-second pause in the fixture (4.0 s to 7.0 s)
// left the player at 9.0 s - two seconds of speech after the pause were skipped along with the pause. A person hears
// that as words cut off after every gap. The hop is now just past the silence the app has already heard, and the clock
// it measures that silence from moves with each hop, so the landing stays within a step of the real end. Long pauses
// still fly by.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });

  const play = async (file, from) => {
    await p.setInputFiles('#lpFile', __dirname + '/' + file);
    await p.waitForTimeout(1200);
    await p.evaluate((t0) => {
      const b = document.getElementById('lpSilBtn');
      if (b && b.getAttribute('aria-pressed') !== 'true') b.click();
      const v = document.getElementById('lpVideo');
      v.muted = false; v.volume = 0.2; v.currentTime = t0;
      return v.play();
    }, from).catch(() => {});
    const s = [];
    for (let i = 0; i < 22; i++) { await p.waitForTimeout(300); s.push(await p.evaluate(() => Math.round(document.getElementById('lpVideo').currentTime * 10) / 10)); }
    await p.evaluate(() => document.getElementById('lpVideo').pause());
    return s;
  };

  // 4 s tone, 3 s pause (4.0-7.0), 5 s tone: the first landing after the pause must be inside the second tone, not
  // past its first two seconds.
  const three = await play('round9377-three-second-silence.mp4', 2.0);
  const firstJump = three.findIndex((t, i) => i > 0 && t - three[i - 1] > 0.8);
  assert.ok(firstJump > 0, 'the pause is still skipped: ' + JSON.stringify(three));
  assert.ok(three[firstJump] < 8.0, 'and the landing is within a step of the pause end (7.0), not two seconds past it: ' + JSON.stringify(three));

  // A six-second pause (4.0-10.0) still flies by: the player must reach the second tone well before the file ends.
  const six = await play('round9381-six-second-silence.mp4', 2.0);
  const reached = six.find((t) => t > 10.2);
  assert.ok(reached !== undefined, 'a six-second pause is still skipped through: ' + JSON.stringify(six));
  assert.ok(six[six.length - 1] >= 10.5 && six[six.length - 1] < 14, 'and playback carries on after it, not racing to the end: ' + JSON.stringify(six.slice(-4)));

  // Round 9382: the remaining overshoot (up to one hop) is a decision, not an unfinished job - a seek-back that hunts
  // the exact end of a pause would land in the silence as often as in the speech and oscillate on the very pauses the
  // feature exists to skip. The reasoning has to stay beside the hop for that to remain true.
  const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'index.html'), 'utf8');
  const at = html.indexOf('var nt = dur ? Math.min(vid.currentTime + 1.6');
  assert.ok(at > 0, 'the hop is where this test expects it');
  const above = html.slice(Math.max(0, at - 1200), at);
  assert.match(above, /decision, not an unfinished job/i, 'the comment says the overshoot is a decision');
  assert.match(above, /oscillate/i, 'and names what a seek-back would do instead');

  console.log('Round 9381: three-second pause lands at ' + three[firstJump] + ' (pause ends 7.0), six-second pause reaches ' + reached + ', ends ' + six[six.length - 1]);
  process.exit(0);
});
