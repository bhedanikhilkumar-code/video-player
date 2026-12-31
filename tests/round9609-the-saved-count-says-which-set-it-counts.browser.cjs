// Round 9609: a number above a ledger has to say what it leaves out. Round 9608 put the saved text file's
// count on the card's set - the videos that hold a whole second - and the file's own "Most watched" rows
// stayed a ledger that lists every video the device remembers (rounds 3482 and 9607). A device with two
// videos opened and never watched therefore read "3 watched videos" over five rows, a summary that did not
// add up against its own body. The count keeps the set it had and names it now, in all three languages,
// so the reader can see the rows it is not counting.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date();
  const vids = {
    aaaaaaaaaaa: { secs: 900, plays: 2, title: 'Watched one' },
    bbbbbbbbbbb: { secs: 900, plays: 2, title: 'Watched two' },
    ccccccccccc: { secs: 450, plays: 1, title: 'Watched three' },
    ddddddddddd: { secs: 0.4, plays: 1, title: 'Tapped once' },
    eeeeeeeeeee: { secs: 0, plays: 3, title: 'Opened only' }
  };
  const run = async (lang, videos) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: s.total, plays: s.plays, firstDay: s.today, videos: s.vids, days: { [s.today]: s.total }, hours: { 21: s.total } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { vids: videos, lang, today: dk(now), total: Object.values(videos).reduce((a, v) => a + (v.secs || 0), 0), plays: Object.values(videos).reduce((a, v) => a + (v.plays || 0), 0) });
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
      const lines = txt.split('\n');
      const total = lines.find((l) => /^(Total watched|कुल देखा|કુલ જોયું)/.test(l)) || '';
      return { card: card.replace(/\s+/g, ' ').trim(), total: total.replace(/\s+/g, ' ').trim(), rows: lines.filter((l) => /^\d+\. /.test(l)) };
    });
  };

  const en = await run('en', vids);
  assert.ok(en.total, 'the file carries a total line, got ' + JSON.stringify(en.total));
  assert.ok(/3 watched videos/.test(en.total), 'the saved count says which videos it counts, got "' + en.total + '"');
  assert.equal(en.rows.length, 5, 'the file still lists every video in its rows, got ' + JSON.stringify(en.rows));
  assert.ok(en.rows.some((l) => l.includes('Tapped once')) && en.rows.some((l) => l.includes('Opened only')), 'including the two the count leaves out, got ' + JSON.stringify(en.rows));
  assert.ok(/3 YouTube videos/.test(en.card), 'and the card still counts the same three, got "' + en.card + '"');

  const hi = await run('hi', vids);
  assert.ok(/3/.test(hi.total), 'Hindi counts the three, got "' + hi.total + '"');
  assert.ok(/\u0926\u0947\u0916\u0947 \u0917\u090f \u0935\u0940\u0921\u093f\u092f\u094b/.test(hi.total), 'in Hindi words, got "' + hi.total + '"');
  const gu = await run('gu', vids);
  assert.ok(/\u0a9c\u0acb\u0aaf\u0ac7\u0ab2\u0abe \u0ab5\u0ac0\u0aa1\u0abf\u0aaf\u0acb/.test(gu.total), 'Gujarati names the set too, got "' + gu.total + '"');

  const one = await run('en', { aaaaaaaaaaa: vids.aaaaaaaaaaa });
  assert.ok(/1 watched video\b/.test(one.total), 'one video reads as a singular, got "' + one.total + '"');
  assert.ok(!/watched videos/.test(one.total), 'and not as a plural, got "' + one.total + '"');
  console.log('PASS the saved count says which videos it counts, and the rows it does not count are still listed');
});
