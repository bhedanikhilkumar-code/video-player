// Round 9607 moved this test's expectations, not its subject. The subject is that a video the panel
// never saw a whole second of is not written up as a zero-second row, and it still holds, on each
// surface by that surface's own rule. The list above the button is a ranking: it is built from round
// 8556's filter, the same videos the count above it adds up (9025), so a video opened and never watched
// and a video played three times with no time on it are not ranked at all. The saved text file's "Most
// watched" list is a ledger: it keeps a row for the video and words it "No watching" or as its play
// count, never as "0 sec" (3482's own fix). A ranking has nothing to rank a video with no whole second
// by; a ledger records that the video was opened. The panel reports a day and says "under a minute"
// about one it watched below the floor (round 9606), and the spreadsheet goes the other way and writes
// no video row without a whole second, because its seconds column is summed (round 9003).
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date();
  const days = { [dk(now)]: 900 };
  const vids = {
    aaaaaaaaaaa: { secs: 900, plays: 2, title: 'Watched' },
    bbbbbbbbbbb: { secs: 0, plays: 0, title: 'Opened only' },
    ccccccccccc: { secs: 0, plays: 3, title: 'Started thrice' }
  };
  const run = async (lang) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 900, plays: 5, firstDay: s.today, videos: s.vids, days: s.days, hours: { 21: 900 } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { days, vids, lang, today: dk(now) });
    await p.setViewportSize({ width: 360, height: 900 });
    await boot();
    return p.evaluate(() => {
      const b = document.getElementById('statsBtn'); if (b) b.click();
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      const rows = [].slice.call(document.querySelectorAll('#statsList li')).map((li) => {
        const t = li.querySelector('.stats-li-title'), n = li.querySelector('.stats-li-nums');
        return { title: t ? t.textContent.trim() : '', nums: n ? n.textContent.trim() : '', all: li.textContent.replace(/\s+/g, ' ').trim() };
      });
      window.__blobText = null;
      const OB = window.Blob;
      window.Blob = function (parts, opts) { try { window.__blobText = String(parts[0]); } catch (e) {} return new OB(parts, opts); };
      document.getElementById('statsTxtBtn').click();
      window.Blob = OB;
      return { rows, txt: String(window.__blobText || '') };
    });
  };
  const byTitle = (rows, t) => rows.find((r) => r.title === t);
  const line = (txt, t) => (txt.split('\n').find((l) => /^\d+\. /.test(l) && l.includes(t)) || '');

  const en = await run('en');
  const watched = byTitle(en.rows, 'Watched');
  assert.ok(watched, 'the video with a whole second is listed, got ' + JSON.stringify(en.rows));
  assert.equal(en.rows.length, 1, 'and it is the only one, got ' + JSON.stringify(en.rows));
  assert.equal(watched.nums, '15 min \u00b7 2 plays', 'a watched video keeps its time and plays, got "' + watched.nums + '"');
  assert.equal(byTitle(en.rows, 'Opened only'), undefined, 'a video opened and never watched is not ranked at all, got ' + JSON.stringify(en.rows));
  assert.equal(byTitle(en.rows, 'Started thrice'), undefined, 'nor is a video with plays and no time, got ' + JSON.stringify(en.rows));
  assert.equal(en.rows.filter((r) => /0 sec/.test(r.all)).length, 0, 'nothing in the ranking says 0 sec, got ' + JSON.stringify(en.rows));
  assert.equal(en.rows.filter((r) => /No watching/.test(r.all)).length, 0, 'and no row of it says No watching, got ' + JSON.stringify(en.rows));
  // The saved file is a ledger, so it keeps both rows and words them without a zero-second figure
  // (round 3484's fix); what it must not do is write "0 sec" for a video the panel never ranked.
  assert.ok(en.txt.length > 40, 'the text file was built');
  assert.match(line(en.txt, 'Opened only'), /No watching/, 'the saved file keeps the never-watched video, worded No watching, got "' + line(en.txt, 'Opened only') + '"');
  assert.match(line(en.txt, 'Started thrice'), /3 plays/, 'and the played-but-untimed one, worded by its plays, got "' + line(en.txt, 'Started thrice') + '"');
  assert.match(line(en.txt, 'Watched'), /15 min \u00b7 2 plays/, 'a watched video keeps its time and plays in the file too, got "' + line(en.txt, 'Watched') + '"');
  assert.doesNotMatch(en.txt, /0 sec/, 'the saved file says 0 sec nowhere, got ' + JSON.stringify(en.txt.split('\n').slice(0, 8)));

  const hi = await run('hi');
  assert.equal(hi.rows.length, 1, 'Hindi ranks the one video, got ' + JSON.stringify(hi.rows));
  assert.equal(hi.rows.filter((r) => /0 \u0938\u0947\u0915\u0902\u0921|No watching/.test(r.all)).length, 0, 'and nothing in it says zero seconds, got ' + JSON.stringify(hi.rows));
  assert.match(line(hi.txt, 'Opened only'), /\u0915\u0941\u091b \u0928\u0939\u0940\u0902 \u0926\u0947\u0916\u093e/, 'the Hindi file words the kept row in Hindi, got "' + line(hi.txt, 'Opened only') + '"');
  assert.doesNotMatch(hi.txt, /0 \u0938\u0947\u0915\u0902\u0921/, 'and says zero seconds nowhere, got ' + JSON.stringify(hi.txt.split('\n').slice(0, 8)));

  const gu = await run('gu');
  assert.equal(gu.rows.length, 1, 'Gujarati ranks the one video, got ' + JSON.stringify(gu.rows));
  assert.equal(gu.rows.filter((r) => /0 \u0ab8\u0ac7\u0a95\u0a82\u0aa1|No watching/.test(r.all)).length, 0, 'and nothing in it says zero seconds, got ' + JSON.stringify(gu.rows));
  assert.match(line(gu.txt, 'Opened only'), /\u0a95\u0a82\u0a88 \u0a9c\u0acb\u0aaf\u0ac1\u0a82 \u0aa8\u0aa5\u0ac0/, 'the Gujarati file words the kept row in Gujarati, got "' + line(gu.txt, 'Opened only') + '"');
  assert.doesNotMatch(gu.txt, /0 \u0ab8\u0ac7\u0a95\u0a82\u0aa1/, 'and says zero seconds nowhere, got ' + JSON.stringify(gu.txt.split('\n').slice(0, 8)));
  console.log('PASS an unwatched video is not ranked, and the saved file words its row without a zero-second figure');
});
