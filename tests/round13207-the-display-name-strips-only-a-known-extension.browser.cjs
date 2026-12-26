// GUARD-BUDGET: 90 s - measured against a 5 s default; it builds a four-file queue and waits on the session title by state.
// Run: node tests/round13207-the-display-name-strips-only-a-known-extension.browser.cjs
// Round 13207 (lane 13): the app names a local file by taking the extension off its file name, and it decided what an
// extension was with one pattern - a dot followed by one to five letters or digits. So "my.trip.2024" was shown as
// "my.trip" and a name like "song.final" would lose ".final": a name was changed for a suffix this player cannot open.
// The strip now takes only the extensions the player opens, and leaves every other name whole.
//
// The guard drives a real queue of four files whose names are the cases: a real extension in lower case, a dotted name
// whose last part is a year, a name with no dot at all, and a real extension in upper case. It waits on the session title
// for each step and fails with the title it did see, so a wrong strip reads as a failure and not as a timeout.
const assert = require('node:assert/strict');

const fixture = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const base = fixture();
  const files = ['clip.mp4', 'my.trip.2024', 'Holiday clip', 'CLIP.MP4'].map((name) => ({ name, mimeType: base.mimeType, buffer: base.buffer }));

  const title = () => p.evaluate(() => {
    const m = navigator.mediaSession.metadata;
    return m ? m.title : null;
  });

  // The title moves through more than one value while a file changes - the raw name can be painted for a moment before the
  // display name - so reading the first match would accept a transient. This waits for the title to hold still, which is the
  // value a person actually sees, and the assertion is against that.
  const settle = async () => {
    let last = null;
    let same = 0;
    for (let i = 0; i < 60; i++) {
      const t = await title();
      if (t === last) {
        same += 1;
        if (same >= 6) return t;
      } else {
        last = t;
        same = 0;
      }
      await p.waitForTimeout(100);
    }
    return last;
  };
  const step = async (file, want, what) => {
    await p.waitForFunction((name) => {
      const v = document.getElementById('lpVideo');
      return !!(v && v.dataset && v.dataset.fileName276 === name);
    }, file, { timeout: 20000 }).catch((e) => { throw new Error('round13207: the page never showed the display name this step loads, so the name read below is not the one the file carries: ' + e.message); });
    assert.equal(await p.evaluate(() => document.getElementById('lpVideo').dataset.fileName276), file, 'premise: ' + file + ' is the file loaded');
    assert.equal(await settle(), want, what);
  };

  await boot();
  await p.locator('#lpFile').setInputFiles(files);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  const rows = await p.evaluate(() => {
    const q = document.getElementById('lpQueue');
    return q ? Array.from(q.querySelectorAll('li')).length : -1;
  });
  assert.equal(rows, 4, 'premise: the app holds a queue of four files');

  await p.evaluate(() => lpVideo.play().catch(() => {}));
  await step('clip.mp4', 'clip', 'a known extension is stripped: clip.mp4 is named clip');

  await p.evaluate(() => document.getElementById('lpNext').click());
  await step('my.trip.2024', 'my.trip.2024', 'a year after a dot is not an extension: my.trip.2024 keeps its whole name');

  await p.evaluate(() => document.getElementById('lpNext').click());
  await step('Holiday clip', 'Holiday clip', 'a name with no dot is named as it is');

  await p.evaluate(() => document.getElementById('lpNext').click());
  await step('CLIP.MP4', 'CLIP', 'a known extension in upper case is stripped: CLIP.MP4 is named CLIP');

  console.log('PASS 13207: clip.mp4 -> clip, my.trip.2024 whole, Holiday clip whole, CLIP.MP4 -> CLIP');
  process.exit(0);
}).catch((e) => { console.error('FAIL 13207: ' + e.message); process.exit(1); });
