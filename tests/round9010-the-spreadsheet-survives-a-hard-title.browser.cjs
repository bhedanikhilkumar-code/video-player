const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => dk(new Date(Date.now() - n * 86400000));
  // Titles that break a spreadsheet written by gluing strings with commas: a comma, a double quote, a
  // newline, an emoji, and Hindi. Every one is a title a real library holds.
  const hard = {
    dQw4w9WgXcQ: { secs: 900, plays: 2, title: 'A, B and C' },
    aaaaaaaaaaa: { secs: 800, plays: 2, title: 'He said "hi" twice' },
    bbbbbbbbbbb: { secs: 700, plays: 2, title: 'first line\nsecond line' },
    ccccccccccc: { secs: 600, plays: 2, title: '\uD83D\uDE00 emoji at the start' },
    eeeeeeeeeee: { secs: 500, plays: 2, title: '\u0939\u093f\u0928\u094d\u0926\u0940 \u0936\u0940\u0930\u094d\u0937\u0915' },
  };
  const days = { [ago(0)]: 3500, [ago(1)]: 1800 };
  await p.evaluate((a) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 3500, plays: 10, firstDay: a.first, videos: a.videos, days: a.days, hours: { 20: 3500 } }));
  }, { videos: hard, days, first: ago(1) });
  await boot();
  const csv = await p.evaluate(async () => {
    window.__csv = null;
    const orig = URL.createObjectURL;
    URL.createObjectURL = function (b) { try { const fr = new FileReader(); fr.onload = function () { window.__csv = String(fr.result); }; fr.readAsText(b); } catch (e) {} return 'blob:t'; };
    const b = document.getElementById('statsCsvBtn'); if (b) b.click();
    await new Promise((r) => setTimeout(r, 700));
    URL.createObjectURL = orig;
    return window.__csv;
  });
  assert.ok(csv && csv.length, 'the spreadsheet was written, got ' + JSON.stringify(csv));

  // A real parser, not a split(','): RFC 4180 quoting, doubled quotes inside a quoted cell, and a
  // newline allowed inside a quoted cell.
  const parse = (text) => {
    const rows = []; let row = []; let cell = ''; let q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\r') { /* dropped, \n closes the row */ }
      else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell.length || row.length) { row.push(cell); rows.push(row); }
    return rows;
  };
  const rows = parse(csv.replace(/^\uFEFF/, '')).filter((r) => r.length && !(r.length === 1 && r[0] === ''));
  const widths = Array.from(new Set(rows.map((r) => r.length)));
  assert.deepEqual(widths, [6], 'every row should have six columns, got widths ' + JSON.stringify(widths) + ' in ' + JSON.stringify(rows.map((r) => r.slice(0, 2))));

  const videoRows = rows.filter((r) => r[0] === 'video');
  assert.equal(videoRows.length, Object.keys(hard).length, 'one row per video, got ' + JSON.stringify(videoRows.map((r) => r[2])));
  Object.keys(hard).forEach((id) => {
    const row = videoRows.find((r) => r[1] === id);
    assert.ok(row, 'no row for ' + id + ', got ' + JSON.stringify(videoRows.map((r) => r[1])));
    assert.equal(row[2], hard[id].title, 'the title came back changed for ' + id + ': ' + JSON.stringify(row[2]) + ' vs ' + JSON.stringify(hard[id].title));
    assert.match(row[5], /^https:\/\/youtu\.be\//, 'the link column holds the link for ' + id + ', got ' + JSON.stringify(row[5]));
  });
  console.log('PASS 9010: five hard titles (comma, quote, newline, emoji, Hindi) come back byte-identical, every row has six columns, and the link stays in its own column');
});
