/* Round 8143 (w2): the sheet says "O with a link open: open the playing video on YouTube at the same
   second". Half of that is testable with no link at all, and it is the half most likely to be wrong:
   the URL the app builds for a video id and a position. It was built inline in the click handler, so
   nothing could check it without opening a tab - and the one rule it has is a rounding rule, which is
   exactly the kind that goes off by one.
   It is a pure function now, window.__vpYtUrl8143(id, t), used by the handler. The rule, asserted
   exactly: below one second there is no time parameter at all (a video opened at "t=0s" is the same
   video with noise in the URL), and from one second on the position is floored, because "at the same
   second" means the second the playhead is inside, not the one it is nearest to.
   The other half of the row - that a real load lands there - is not driven and is not asserted here:
   the harness stubs the player, and a stub proving a stub is not evidence.
   Also driven: with a local file and no link, pressing O must not open anything, and must say why. A
   key that opens a YouTube tab for a video that has no id would be worse than one that does nothing. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  await pick([files[0]]);
  await p.waitForFunction(() => { const v = document.querySelector('#lpVideo'); return v && isFinite(v.duration) && v.duration > 5; }, null, { timeout: 30000 });

  const cases = await p.evaluate(() => {
    const f = window.__vpYtUrl8143;
    if (typeof f !== 'function') return { missing: true };
    return {
      zero: f('dQw4w9WgXcQ', 0),
      half: f('dQw4w9WgXcQ', 0.5),
      justUnder: f('dQw4w9WgXcQ', 0.999),
      one: f('dQw4w9WgXcQ', 1),
      twelvePointNine: f('dQw4w9WgXcQ', 12.9),
      anHour: f('dQw4w9WgXcQ', 3599.99),
      other: f('M7lc1UVf-VE', 42),
    };
  });
  assert.ok(!cases.missing, 'the app builds the URL through a function that can be checked');

  assert.equal(cases.zero, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'at zero there is no time parameter: ' + cases.zero);
  assert.equal(cases.half, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'below one second there is still none: ' + cases.half);
  assert.equal(cases.justUnder, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'a hair under one second is still none: ' + cases.justUnder);
  assert.equal(cases.one, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1s', 'one second exactly starts the time parameter: ' + cases.one);
  assert.equal(cases.twelvePointNine, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=12s', 'twelve point nine floors to twelve, the second it is inside: ' + cases.twelvePointNine);
  assert.equal(cases.anHour, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3599s', 'just under an hour floors to 3599, not 3600: ' + cases.anHour);
  assert.equal(cases.other, 'https://www.youtube.com/watch?v=M7lc1UVf-VE&t=42s', 'the id is the one it was given: ' + cases.other);

  // With a local file there is no video id, so O must refuse and say why rather than open a tab.
  const refused = await p.evaluate(async () => {
    window.__opened8143 = [];
    const realOpen = window.open;
    window.open = function (u) { window.__opened8143.push(String(u)); return null; };
    const btn = document.getElementById('ytOpenBtn');
    if (btn) btn.click();
    await new Promise((r) => setTimeout(r, 300));
    window.open = realOpen;
    const msg = document.getElementById('shareMsg');
    return { opened: window.__opened8143.slice(), msg: msg ? msg.textContent : '' };
  });
  assert.deepEqual(refused.opened, [], 'nothing was opened for a file that is not a link: ' + JSON.stringify(refused.opened));
  assert.match(refused.msg, /Load a video first/i, 'it says what is missing instead of doing nothing: ' + refused.msg);

  assert.deepEqual(errors, []);
  console.log('PASS the YouTube URL rule holds at 0, 0.5, 0.999, 1, 12.9 and 3599.99 seconds, and O refuses a local file by name');
}).catch((e) => { console.error(e); process.exitCode = 1; });
