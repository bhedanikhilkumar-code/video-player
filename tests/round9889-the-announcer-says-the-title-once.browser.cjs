// Round 9889: the announcer said the same video twice.
//
// #backgroundVideo is the app's off-screen announcer: it says what is now playing, for a person who cannot see the
// player. Loading a video wrote it twice - "Video dQw4w9WgXcQ" while the title was still being fetched, then the title
// when it arrived - so one fact interrupted twice, and the first of the two was an id, not a name.
//
// The promise it makes is a name, once. A bare id still goes into the line (a person who reaches it can read it), it is
// just not announced: the region is polite only when it has a name to say. Measured by watching the line's text and its
// aria-live value together, so the test fails on the count and on the placeholder, not on an attribute alone.
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();
  await p.waitForTimeout(1200);
  await p.evaluate(() => {
    window.__bg9889 = [];
    const bg = document.getElementById('backgroundVideo');
    const seen = () => ({
      text: (bg.textContent || '').replace(/\s+/g, ' ').trim(),
      live: bg.getAttribute('aria-live') || '',
    });
    let last = seen();
    new MutationObserver(() => {
      const now = seen();
      if (now.text === last.text) return;
      window.__bg9889.push({ text: now.text, live: now.live, from: last.text });
      last = now;
    }).observe(bg, { subtree: true, childList: true, characterData: true });
  });

  await stub.mount(p, c, 'dQw4w9WgXcQ');
  await p.waitForTimeout(4000);

  const writes = await p.evaluate(() => window.__bg9889);
  const announced = writes.filter((w) => w.live !== 'off');
  const idOnly = /^Video [A-Za-z0-9_-]{11}$/;

  assert.equal(writes.length >= 1, true, 'the announcer said something about the loaded video (' + JSON.stringify(writes) + ')');
  assert.deepEqual(announced.map((w) => w.text), ['Stub video'],
    'the announcer names the video once, and it is the title, not the id (' + JSON.stringify(writes) + ')');
  for (const w of writes) {
    if (idOnly.test(w.text)) assert.equal(w.live, 'off', 'a bare id is written for reading, not announced (' + JSON.stringify(w) + ')');
  }

  const final = await p.evaluate(() => ({
    text: (document.getElementById('backgroundVideo').textContent || '').trim(),
    live: document.getElementById('backgroundVideo').getAttribute('aria-live'),
  }));
  assert.equal(final.text, 'Stub video', 'the line still says what is playing (' + JSON.stringify(final) + ')');
  assert.equal(final.live, 'polite', 'the region is live again once it has a name to say (' + JSON.stringify(final) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS one video load: ' + writes.length + ' write(s) into the announcer, ' + announced.length + ' announced (' + JSON.stringify(announced.map((w) => w.text)) + '), the rest read-only');
}).catch((e) => { console.error(e); process.exitCode = 1; });
