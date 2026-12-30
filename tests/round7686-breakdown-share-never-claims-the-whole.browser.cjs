// Round 7686: a channel or tag that holds 99.5% of the watching printed "100%" beside a list that
// also holds another channel's or tag's own minute - the row claimed the whole the page is visibly
// showing it does not hold. Round 7521 put the same rule on the finish rate (100% only when every
// started video is done); the two breakdown rows and the saved file's two lists keep it now: a row
// that does not hold everything never rounds up to 100%, and a row that holds all of it still reads
// 100%. This supersedes the "100%" rows recorded in round 7517 and round 7524, whose expectations
// move with the decision.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; days[dk(new Date())] = 12000;
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [] }));
    localStorage.setItem('vp-chanmap.v1', JSON.stringify({ aaaaaaaaaaa: 'Long channel', bbbbbbbbbbb: 'Short channel' }));
    localStorage.setItem('vp-tags.v1', JSON.stringify({ aaaaaaaaaaa: ['cooking'], bbbbbbbbbbb: ['music'] }));
  }, { total: 12000, plays: 6, videos: {
      aaaaaaaaaaa: { secs: 11940, plays: 5, title: 'Long one' },
      bbbbbbbbbbb: { secs: 60, plays: 1, title: 'Short one' }
    }, days, hours: {} });
  await boot();
  const rows = await p.evaluate(() => {
    const out = {};
    const ch = document.getElementById('statsChanBtn'); if (ch) ch.click();
    const cl = document.getElementById('statsChanList');
    out.chan = cl ? [].map.call(cl.querySelectorAll('[role="listitem"]'), (n) => n.textContent) : null;
    const tg = document.getElementById('statsTagBtn'); if (tg) tg.click();
    const tl = document.getElementById('statsTagList');
    out.tag = tl ? [].map.call(tl.querySelectorAll('[role="listitem"]'), (n) => n.textContent) : null;
    out.file = typeof window.__vpBreakdownLines3453 === 'function' ? window.__vpBreakdownLines3453() : null;
    return out;
  });
  assert.deepEqual(rows.chan, ['Long channel · 3 hr 19 min · 99%', 'Short channel · 1 min · 1%'],
    'a channel holding 99.5% of the watching does not claim 100% while another channel is listed, got ' + JSON.stringify(rows.chan));
  assert.deepEqual(rows.tag, ['cooking · 3 hr 19 min · 99%', 'music · 1 min · 1%'],
    'a tag holding 99.5% of the tagged watching does not claim 100% while another tag is listed, got ' + JSON.stringify(rows.tag));
  const fileChan = (rows.file || []).filter((l) => /Long channel|Short channel/.test(l));
  const fileTag = (rows.file || []).filter((l) => /^cooking|^music/.test(l));
  assert.deepEqual(fileChan, ['Long channel · 3 hr 19 min · 99%', 'Short channel · 1 min · 1%'],
    'the saved file writes the same share as the card, got ' + JSON.stringify(fileChan));
  assert.deepEqual(fileTag, ['cooking · 3 hr 19 min · 99%', 'music · 1 min · 1%'],
    'the saved file writes the same tag share as the card, got ' + JSON.stringify(fileTag));
  console.log('PASS a breakdown row that does not hold the whole never prints 100%');
});
