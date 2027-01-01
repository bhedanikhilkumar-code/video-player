// Round 9608: the card's total and the saved text file's total are the same sentence about the same
// device, and they counted "videos" two ways. Round 9025 put the card's count on the videos that hold a
// whole second, the set its list ranks and the spreadsheet writes rows for (9003). The file kept counting
// every video the device remembers, so a device with two videos opened and never watched said
// "3 YouTube videos" on screen and "5 videos" in the file saved to compare it later.
// The fix is one reader: the file's total counts the same set the card counts. The file's "Most watched"
// list stays a ledger and still keeps the sub-second rows (rounds 3482 and 9607), so this test holds both
// halves - the count agrees with the card, and the ledger still lists the video the count leaves out.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date();
  const days = { [dk(now)]: 2250 };
  const vids = {
    aaaaaaaaaaa: { secs: 900, plays: 2, title: 'Watched one' },
    bbbbbbbbbbb: { secs: 900, plays: 2, title: 'Watched two' },
    ccccccccccc: { secs: 450, plays: 1, title: 'Watched three' },
    ddddddddddd: { secs: 0.4, plays: 1, title: 'Tapped once' },
    eeeeeeeeeee: { secs: 0, plays: 3, title: 'Opened only' }
  };
  const run = async (lang) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 2250, plays: 9, firstDay: s.today, videos: s.vids, days: s.days, hours: { 21: 2250 } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { days, vids, lang, today: dk(now) });
    await p.setViewportSize({ width: 360, height: 900 });
    await boot();
    return p.evaluate(() => {
      const b = document.getElementById('statsBtn'); if (b) b.click();
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      const card = (document.getElementById('statsTotal') || {}).textContent || '';
      window.__blobText = null;
      const OB = window.Blob;
      window.Blob = function (parts, opts) { try { window.__blobText = String(parts[0]); } catch (e) {} return new OB(parts, opts); };
      document.getElementById('statsTxtBtn').click();
      window.Blob = OB;
      const txt = String(window.__blobText || '');
      const total = (txt.split('\n').find((l) => l.indexOf(':') > 0 && /\d/.test(l) && l.split(':').slice(1).join(':').trim().length && /^(Total watched|कुल देखा|કુલ જોયું)/.test(l)) || '');
      const rows = txt.split('\n').filter((l) => /^\d+\. /.test(l));
      return { card: card.replace(/\s+/g, ' ').trim(), txt, total, rows };
    });
  };
  const cardCount = (s) => { const m = s.match(/(\d+)\s+\S*\s*(videos?|वीडियो|વીડિયો)/); return m ? Number(m[1]) : null; };
  // Round 9609 put the set's name into the count ("3 watched videos"), so the reader allows the word between
  // the number and the word it counts; the assertion is unchanged - the file counts what the card counts.
  const fileCount = (s) => { const m = s.match(/(\d+)\s+[^\d·]*?(videos?|वीडियो|વીડિયો)\s*$/); return m ? Number(m[1]) : null; };

  const en = await run('en');
  assert.ok(en.card, 'the card total is on screen, got "' + en.card + '"');
  assert.ok(en.total, 'the file carries a total line, got ' + JSON.stringify(en.txt.split('\n').slice(0, 6)));
  assert.equal(cardCount(en.card), 3, 'the card counts the three videos with watching, got "' + en.card + '"');
  assert.equal(fileCount(en.total), cardCount(en.card), 'the saved file counts the same videos the card counts, got file "' + en.total + '" against card "' + en.card + '"');
  // The ledger half: the count may leave a sub-second video out, but the file's own rows still list it.
  assert.ok(en.rows.some((l) => l.includes('Tapped once')), 'the file still lists the sub-second video in its rows, got ' + JSON.stringify(en.rows));
  assert.ok(en.rows.some((l) => l.includes('Opened only')), 'and the one opened and never watched, got ' + JSON.stringify(en.rows));

  const hi = await run('hi');
  assert.equal(fileCount(hi.total), 3, 'Hindi counts the same three videos in the saved file, got "' + hi.total + '"');
  assert.ok(/\u0935\u0940\u0921\u093f\u092f\u094b/.test(hi.total), 'and says it in Hindi, got "' + hi.total + '"');
  const gu = await run('gu');
  assert.equal(fileCount(gu.total), 3, 'Gujarati counts the same three videos in the saved file, got "' + gu.total + '"');
  assert.ok(/\u0ab5\u0ac0\u0aa1\u0abf\u0aaf\u0acb/.test(gu.total), 'and says it in Gujarati, got "' + gu.total + '"');
  console.log('PASS the saved total counts the videos the card counts, and the file still lists the ones it leaves out');
});
