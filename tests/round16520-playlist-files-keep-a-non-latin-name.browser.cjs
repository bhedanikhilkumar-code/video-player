// Round 16520 (w29): a playlist saved as a file keeps its name when the name is not in Latin letters.
//
// Measured on the base with a playlist called "सिनेमा": the three save chips build the file name by stripping everything
// outside [A-Za-z0-9_ -], so the name came out empty and every file was "playlist-list.json", "video-player-playlist-list.txt",
// "video-player-playlist-list.m3u" - the file no longer says which playlist it is, in the app's own two other languages.
// GUARD-BUDGET: 90 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();

    const seed = async (name) => {
      await p.evaluate((name) => {
        localStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-lang-offer.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [], qcur: 0 }));
        localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: name, items: [{ id: 'plvid000000', title: 'song 0' }] }]));
      }, name);
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForTimeout(1600);
      // record the name each save chip puts on the file instead of letting the browser download it
      await p.evaluate(() => {
        window.__dlNames = [];
        const proto = HTMLAnchorElement.prototype;
        if (!proto.__vpRec) {
          const orig = proto.click;
          proto.click = function () {
            if (this.download) window.__dlNames.push(this.download);
            return orig.apply(this, arguments);
          };
          proto.__vpRec = true;
        }
      });
    };

    const saveWith = async (label) => {
      const opened = await p.evaluate(() => {
        const more = Array.from(document.querySelectorAll('#plList button')).find((x) => /More/.test(x.textContent || '') && x.closest('li.pl-item'));
        if (!more) return 'no-more';
        more.click();
        return 'opened';
      });
      await p.waitForTimeout(500);
      const clicked = await p.evaluate((label) => {
        const b = Array.from(document.querySelectorAll('#plList button')).find((x) => (x.textContent || '').trim() === label && x.closest('li.pl-item'));
        if (!b) return 'missing';
        b.click();
        return 'clicked';
      }, label);
      await p.waitForTimeout(700);
      return { opened, clicked, names: await p.evaluate(() => window.__dlNames.slice()) };
    };

    await seed('सिनेमा');
    const json = await saveWith('Export');
    assert.equal(json.clicked, 'clicked', 'the Export chip is there: ' + JSON.stringify(json));
    assert.deepEqual(json.names, ['playlist-सिनेमा.json'], 'the exported file is named after the playlist: ' + JSON.stringify(json));

    await seed('सिनेमा');
    const txt = await saveWith('Save as text file');
    assert.equal(txt.clicked, 'clicked', 'the text-file chip is there: ' + JSON.stringify(txt));
    assert.deepEqual(txt.names, ['video-player-playlist-सिनेमा.txt'], 'the text file is named after the playlist: ' + JSON.stringify(txt));

    await seed('सिनेमा');
    const m3u = await saveWith('Save as .m3u');
    assert.equal(m3u.clicked, 'clicked', 'the .m3u chip is there: ' + JSON.stringify(m3u));
    assert.deepEqual(m3u.names, ['video-player-playlist-सिनेमा.m3u'], 'the .m3u file is named after the playlist: ' + JSON.stringify(m3u));

    // a Latin name keeps the name it always had
    await seed('Road Trip');
    const ascii = await saveWith('Export');
    assert.deepEqual(ascii.names, ['playlist-Road-Trip.json'], 'a Latin name is unchanged: ' + JSON.stringify(ascii));

    console.log('PASS playlist-files-keep-a-non-latin-name: a playlist called सिनेमा saves as playlist-सिनेमा.json / .txt / .m3u, and Road Trip is unchanged');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
