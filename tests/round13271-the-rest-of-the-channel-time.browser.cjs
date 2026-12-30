// Round 13271 (w11): the channel breakdown's column did not add up to the whole its own note names. The note under the
// column says it divides the time on videos whose channel is known; the list draws the channels with a minute or more,
// ten at most, so a channel under a minute (or one past the tenth) left the column at 97% under a note that named the
// whole - the missing 3% had no line, and the person reading the list had to guess where it went. Round 10060 named the
// count past ten; the time those rows do not hold was never named.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

const VIDS = [
  ['aaaaaaaaaaa', 'Alpha one', 'Alpha', 400],
  ['bbbbbbbbbbb', 'Alpha two', 'Alpha', 200],
  ['ccccccccccc', 'Beta one', 'Beta', 300],
  ['ddddddddddd', 'Beta two', 'Beta', 100],
  ['eeeeeeeeeee', 'Gamma one', 'Gamma', 120],
  ['fffffffffff', 'Delta one', 'Delta', 30],
];

test(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(1500);
  await p.evaluate((rows) => {
    localStorage.clear();
    const vids = rows.map((r) => ({ id: r[0], title: r[1], name: r[1] }));
    const chans = {}, secs = {}, videos = {};
    rows.forEach((r) => { chans[r[0]] = r[2]; videos[r[0]] = { secs: r[3], plays: 1 }; });
    localStorage.setItem('vp-library.v1', JSON.stringify({ videos: vids, queue: vids, qcur: null, later: [], favs: [], hist: [] }));
    localStorage.setItem('vp-chanmap.v1', JSON.stringify(chans));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1150, plays: 6, videos: videos }));
  }, VIDS);
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(2200);
  await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('stats'); });
  await p.waitForTimeout(600);
  const line = await p.evaluate(() => {
    const el = document.getElementById('statsTopChan');
    return el ? el.textContent : null;
  });
  assert.equal(line, 'Top channels: Alpha 10 min \u00b7 Beta 6 min \u00b7 Gamma 2 min', 'the three-channel line still names the top three');

  const btn = await p.$('#statsChanBtn');
  assert.ok(btn, 'the channel breakdown button is there');
  await btn.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(300);
  await btn.click();
  await p.waitForTimeout(500);

  const rows = await p.evaluate(() => {
    const list = document.getElementById('statsChanList');
    return list ? Array.from(list.children).map((c) => c.textContent) : null;
  });
  assert.ok(rows && rows.length >= 4, 'the list draws its rows: ' + JSON.stringify(rows));
  assert.equal(rows[0], 'Alpha \u00b7 10 min \u00b7 52%', 'Alpha holds 600 s of 1150');
  assert.equal(rows[1], 'Beta \u00b7 6 min \u00b7 35%', 'Beta holds 400 s of 1150');
  assert.equal(rows[2], 'Gamma \u00b7 2 min \u00b7 10%', 'Gamma holds 120 s of 1150');
  // The defect: the column stopped at 97% under a note that names the whole, and the 30 s on Delta had no row.
  assert.equal(rows[3], 'Other channels \u00b7 30 sec \u00b7 3%',
    'the time on the channels the list leaves out gets its own row, so the column adds up to the whole the note divides: ' + JSON.stringify(rows));
  assert.ok(/^of time on videos with a known channel$/.test(rows[rows.length - 1]), 'the note still names the whole it divides');

  const printed = rows.slice(0, -1).map((r) => {
    const m = r.match(/\u00b7 (<?\d+)%$/);
    return m ? (m[1] === '<1%' ? 0.5 : Number(m[1])) : NaN;
  });
  assert.ok(printed.every((n) => !Number.isNaN(n)), 'every row carries a share: ' + JSON.stringify(rows));
  assert.equal(printed.reduce((a, b) => a + b, 0), 100,
    'the column adds up to the whole the note names, not to the part it happens to draw: ' + JSON.stringify(rows));
  console.log('round 13271: the channel breakdown names the time it leaves out, and its column adds up to the whole');
});
