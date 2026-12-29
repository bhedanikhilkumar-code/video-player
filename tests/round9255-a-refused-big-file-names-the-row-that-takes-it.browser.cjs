// Round 9255: when the own-subtitle row refuses a file for being too big, it names the row that takes it.
//
// The two subtitle rows have different limits - 600 KB for the own row, 2 MB for the <track> row - and the refusal only
// ever named the smaller one. A person who picked a 700 KB file was told a limit and left holding a file they had already
// chosen, with the way forward one control up the page. The line names it now.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9255-'));
  const big = path.join(dir, 'big.vtt');
  const small = path.join(dir, 'small.vtt');
  // about 1.1 MB of cues: over this row's 600 KB limit and under the <track> row's 2 MB
  const cues = [];
  for (let i = 0; i < 9000; i++) {
    const t = (i % 600) * 0.1 + 1;
    const stamp = (s) => {
      const m = Math.floor(s / 60), sec = (s % 60).toFixed(3).padStart(6, '0');
      return '00:' + String(m).padStart(2, '0') + ':' + sec;
    };
    cues.push(stamp(t) + ' --> ' + stamp(t + 0.08) + '\ncaption line number ' + i + ' with enough words to take space\n');
  }
  fs.writeFileSync(big, 'WEBVTT\n\n' + cues.join('\n'));
  fs.writeFileSync(small, 'WEBVTT\n\n00:00:01.000 --> 00:00:05.000\none line\n');
  const size = fs.statSync(big).size;
  assert.ok(size > 600 * 1024 && size < 2 * 1024 * 1024, 'the fixture sits between the two limits (' + size + ')');

  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.src && !v.hidden && v.duration > 0; }, null, { timeout: 30000 });
  await p.waitForTimeout(600);

  await p.setInputFiles('#subFile314', big);
  await p.waitForTimeout(1200);
  const refused = await p.evaluate(() => (document.getElementById('subMsg314') || {}).textContent || '');
  assert.match(refused, /600 KB/, 'the row still names its own limit (' + JSON.stringify(refused) + ')');
  assert.match(refused, /2 MB/, 'and names the row that takes the file up to 2 MB (' + JSON.stringify(refused) + ')');

  // and that row really does take it
  await p.setInputFiles('#lpSubFile', big);
  await p.waitForTimeout(2500);
  const accepted = await p.evaluate(() => (document.getElementById('lpSubMsg') || {}).textContent || '');
  assert.match(accepted, /loaded/i, 'the other row takes the same file (' + JSON.stringify(accepted) + ')');
  assert.ok(!/too large/i.test(accepted), 'and does not refuse it (' + JSON.stringify(accepted) + ')');

  console.log('PASS refused=' + JSON.stringify(refused) + ' accepted=' + JSON.stringify(accepted));
});
