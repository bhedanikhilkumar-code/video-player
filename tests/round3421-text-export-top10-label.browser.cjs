const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ids = ['aaaaaaaaaaa','bbbbbbbbbbb','ccccccccccc','ddddddddddd','eeeeeeeeeee','fffffffffff','ggggggggggg','hhhhhhhhhhh','iiiiiiiiiii','jjjjjjjjjjj','kkkkkkkkkkk','lllllllllll'];
  const videos = {}; let total = 0;
  ids.forEach((id, i) => { videos[id] = { secs: 3600 - i * 100, plays: 12 - i, title: 'Video ' + (i + 1) }; total += 3600 - i * 100; });
  const days = {}; days[dk(new Date())] = total;
  const grab = async (st, lang) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(s.st));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang || 'en', langPick360: true, lowFxHinted: true }));
    }, { st, lang });
    await boot();
    return p.evaluate(() => {
      window.__blobText = null;
      const OB = window.Blob;
      window.Blob = function (parts, opts) { try { window.__blobText = String(parts[0]); } catch (e) {} return new OB(parts, opts); };
      document.getElementById('statsTxtBtn').click();
      return window.__blobText;
    });
  };
  const many = await grab({ total, plays: 60, videos, days, hours: { 21: total } });
  assert.ok(many && many.length > 40, 'the text file was built');
  assert.match(many, /Most watched \(top 10\):/, 'the heading says it is the top 10, got ' + JSON.stringify(many.split('\n').filter((l) => /Most watched/.test(l))));
  assert.equal((many.match(/youtu\.be\//g) || []).length, 10, 'and the file lists exactly ten videos');
  const four = { aaaaaaaaaaa: videos.aaaaaaaaaaa, bbbbbbbbbbb: videos.bbbbbbbbbbb, ccccccccccc: videos.ccccccccccc, ddddddddddd: videos.ddddddddddd };
  const few = await grab({ total: 3600, plays: 4, videos: four, days, hours: { 21: 3600 } });
  assert.match(few, /Most watched:/, 'with four videos the heading stays plain, got ' + JSON.stringify(few.split('\n').filter((l) => /Most watched/.test(l))));
  assert.ok(!/top 10/.test(few), 'and does not claim a top ten');
  const hi = await grab({ total, plays: 60, videos, days, hours: { 21: total } }, 'hi');
  assert.match(hi, /\u091f\u0949\u092a 10/, 'the Hindi file names the top ten in Hindi, got ' + JSON.stringify(hi.split('\n').filter((l) => /\u0938\u092c\u0938\u0947/.test(l))));
  console.log('PASS the saved text file says when its video list is the top ten');
});
