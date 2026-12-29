// Round 13285 (w11): the tag breakdown's column did not add up to the whole its own note names either. The note under
// the column says it divides the time on tagged videos; the list draws the tags with a minute or more, ten at most, so a
// tag under a minute (or one past the tenth) left the column short of the whole with nothing to explain the difference.
// Round 13271 closed the same hole in the channel list one card above with a remainder row; this is the same shape, with
// one difference the tag list forces: its shares can honestly pass 100% because a video with several tags counts in each
// of them, so the remainder is the rest of the apportionment's own total, not the rest of 100.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

// Four videos, one tag each: alpha 400 s, beta 300 s, gamma 100 s, tiny 30 s. The whole is 830 s on tagged videos; the
// list draws the three tags with a minute or more and leaves tiny out.
const VIDS = [
  ['aaaaaaaaaaa', 'Alpha one', 400, ['alpha']],
  ['bbbbbbbbbbb', 'Beta one', 300, ['beta']],
  ['ccccccccccc', 'Gamma one', 100, ['gamma']],
  ['ddddddddddd', 'Tiny one', 30, ['tiny']],
];

test(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(1500);
  await p.evaluate((rows) => {
    localStorage.clear();
    const vids = rows.map((r) => ({ id: r[0], title: r[1], name: r[1] }));
    const videos = {}, tags = {};
    rows.forEach((r) => { videos[r[0]] = { secs: r[2], plays: 1 }; tags[r[0]] = r[3]; });
    localStorage.setItem('vp-library.v1', JSON.stringify({ videos: vids, queue: vids, qcur: null, later: [], favs: [], hist: [] }));
    localStorage.setItem('vp-tags.v1', JSON.stringify(tags));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 830, plays: 4, videos: videos }));
  }, VIDS);
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(2200);
  await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('stats'); });
  await p.waitForTimeout(600);

  const btn = await p.$('#statsTagBtn');
  assert.ok(btn, 'the tag breakdown button is there');
  await btn.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(300);
  await btn.click();
  await p.waitForTimeout(500);

  const rows = await p.evaluate(() => {
    const list = document.getElementById('statsTagList');
    return list ? Array.from(list.children).map((c) => c.textContent) : null;
  });
  assert.ok(rows && rows.length >= 4, 'the list draws its rows: ' + JSON.stringify(rows));
  assert.equal(rows[0], 'alpha \u00b7 6 min \u00b7 48%', 'alpha holds 400 s of 830');
  assert.equal(rows[1], 'beta \u00b7 5 min \u00b7 36%', 'beta holds 300 s of 830');
  assert.equal(rows[2], 'gamma \u00b7 1 min \u00b7 12%', 'gamma holds 100 s of 830');

  // The defect: the column stopped at 96% under a note that names the whole, and the 30 s on the tag under a minute had
  // no row.
  assert.equal(rows[3], 'Other tags \u00b7 30 sec \u00b7 4%',
    'the time on the tags the list leaves out gets its own row, so the column adds up to the whole the note divides: ' + JSON.stringify(rows));
  const note = rows[rows.length - 1];
  assert.ok(/^of time on tagged videos\./.test(note), 'the note still names the whole it divides: ' + note);
  assert.ok(/can add up to more than 100%/.test(note), 'and it still says the shares can pass 100%, which is about a different fact: ' + note);

  // The last case is the arithmetic, so a failure names the sum rather than a row.
  const printed = rows.slice(0, -1).map((r) => {
    const m = r.match(/\u00b7 (<?\d+)%$/);
    return m ? (m[1] === '<1%' ? 0.5 : Number(m[1])) : NaN;
  });
  assert.ok(printed.every((n) => !Number.isNaN(n)), 'every row carries a share: ' + JSON.stringify(rows));
  assert.equal(printed.reduce((a, b) => a + b, 0), 100,
    'the column adds up to the whole the note names, not to the part it happens to draw: ' + JSON.stringify(rows));
  console.log('round 13285: the tag breakdown names the time it leaves out, and its column adds up to the whole');
});
