// Round 12762 (queue lane): the up-next strip named a renamed video by the title it used to have.
// Renaming a video is a normal thing to do here - the info card's Rename chip writes prefs.customNames480 and every list
// row, the info card and the history lines all print customName480(id) || title || id. The strip's own aria-label already
// did that, but its visible text did not: it printed item.title. So a video renamed "My Own Name" read "My Own Name" in
// its queue row and "Video B" on the strip one line above it, and the chip's visible text was not the name a screen
// reader said ("Video B - My Own Name").
// Measured on the tip with a queue of three and the middle one renamed: row "My Own Name", strip text "Video B", strip
// aria-label "Video B - My Own Name". The repair is one name used twice: customName480(id) || title || "Video id" for the
// visible text and for the chip's name.
// What this cannot measure: the rename chip itself (it needs the info card and a loaded video); the state is seeded the
// way that chip leaves it, in vp-prefs.v1's customNames480.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round12762-the-strip-names-a-renamed-video-by-its-own-name.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p }) => {
    await p.evaluate(() => {
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.upnextSecs = 5; pr.autoCont = true;
      pr.customNames480 = { 'aqz-KE-bpKQ': 'My Own Name' };
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
      localStorage.setItem('vp-queue-modes.v1', JSON.stringify({ shuffle: false, repeat: false, auto: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({
        queue: [{ id: 'dQw4w9WgXcQ', title: 'Video A' }, { id: 'aqz-KE-bpKQ', title: 'Video B' },
                { id: 'jNQXAC9IVRw', title: 'Video C' }], favs: [], later: [], hist: [] }));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1500);
    await fake.install(p);
    await p.evaluate(() => { document.querySelector('#queueList .lib-item[data-vid="dQw4w9WgXcQ"] .lib-open').click(); });
    await p.waitForFunction(() => String((document.querySelector('#url, #linkInput, input[type="url"]') || {}).value || '').indexOf('dQw4w9') >= 0, null, { timeout: 20000 });
    await p.waitForTimeout(600);

    const read = () => p.evaluate(() => ({
      strip: [...document.querySelectorAll('#upnext3 .uq3-item')].map((b) => ({
        text: (b.querySelector('.uq3-t') || {}).textContent || '',
        label: b.getAttribute('aria-label') || '',
      })),
      rows: [...document.querySelectorAll('#queueList .lib-item')].map((li) => ((li.querySelector('.lib-open') || {}).textContent || '').trim().split('\n')[0]),
    }));
    const s = await read();

    // The queue's own row is the promise: it shows the name the person gave the video.
    assert.match(s.rows[1], /My Own Name/, 'the queue row for the renamed video shows the name it was given (' + JSON.stringify(s.rows) + ')');

    // The strip above it has to say the same thing.
    assert.equal(s.strip[0].text, 'My Own Name', 'the strip names the renamed video by its own name, not by its old title (got "' + s.strip[0].text + '")');
    assert.equal(s.strip[0].label, 'My Own Name', 'and the name a screen reader hears is the same one the eye reads (got "' + s.strip[0].label + '")');

    // A video nobody renamed is untouched.
    assert.equal(s.strip[1].text, 'Video C', 'a video that was not renamed keeps its title (' + s.strip[1].text + ')');
    assert.equal(s.strip[1].label, 'Video C', 'and its name (' + s.strip[1].label + ')');
  });
  console.log('PASS round 12762: the up-next strip names a renamed video by the name its queue row uses, in the text and in the accessible name, and leaves an unrenamed video alone.');
})().catch((e) => { console.error('FAIL round 12762:', e && e.message); process.exit(1); });
