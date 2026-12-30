// Round 8502: the tag breakdown's rows can add up to well past 100% - a video with several tags is
// counted in each of them - and the only line explaining that said "a video with several tags counts
// for each", which describes the counting but not the number a reader gets when they add the column
// up. The note names the overlap now, in the app's language, on the card and in the saved text file.
// This test also proves the sentence is true of the panel it sits under: the seeded rows really do
// sum past 100%.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; days[dk(new Date())] = 1000;
  const seed = (lang) => p.evaluate(([s, l]) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [] }));
    localStorage.setItem('vp-tags.v1', JSON.stringify({ aaaaaaaaaaa: ['cooking', 'evening'], bbbbbbbbbbb: ['cooking'] }));
    localStorage.removeItem('vp-chanmap.v1');
  }, [{ total: 1000, plays: 4, videos: { aaaaaaaaaaa: { secs: 600, plays: 2, title: 'A' }, bbbbbbbbbbb: { secs: 400, plays: 2, title: 'B' } }, days, hours: {} }, lang]);
  const read = async () => {
    await boot();
    return p.evaluate(() => {
      const b = document.getElementById('statsTagBtn'); if (b && !b.hidden) b.click();
      const list = document.getElementById('statsTagList');
      const rows = list ? [].map.call(list.children, (n) => n.textContent) : [];
      const saved = (typeof window.__vpBreakdownLines3453 === 'function' ? window.__vpBreakdownLines3453() : []);
      return { rows, saved };
    });
  };
  await seed('en');
  const en = await read();
  const enRows = en.rows.filter((r) => /%$/.test(r));
  const pcts = enRows.map((r) => Number((r.match(/(\d+)%$/) || [])[1]));
  assert.deepEqual(pcts, [100, 60], 'the seeded tag rows hold 160% between them, got ' + JSON.stringify(enRows));
  const enNote = en.rows[en.rows.length - 1];
  assert.match(enNote, /can add up to more than 100%/, 'the note says the shares can add up past the whole, got ' + JSON.stringify(enNote));
  assert.ok(en.saved.some((l) => /can add up to more than 100%/.test(l)), 'the saved file carries the same sentence, got ' + JSON.stringify(en.saved));

  await seed('hi');
  const hi = await read();
  const hiNote = hi.rows[hi.rows.length - 1];
  assert.match(hiNote, /\u091c\u0941\u0921\u093c \u0938\u0915\u0924\u0947 \u0939\u0948\u0902/, 'the Hindi note says it too, got ' + JSON.stringify(hiNote));
  assert.ok(!/add up to more than/.test(hiNote), 'and not in English, got ' + JSON.stringify(hiNote));
  console.log('PASS the tag note says its shares can add up past 100%, and the seeded rows do');
});
