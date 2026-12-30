// GUARD-BUDGET: 60 s - one boot with a seeded download history, the panel row read, then the two exports read.
// Round 16130 (downloader): the history row and its exports name the codec the file was actually made in.
//
// The downloader lets a person pick m4a / wav / ogg / opus instead of MP3, and the card records the codec it asked for in the
// history entry. The panel's own label logic reads that codec ("M4A - title"), and both exports read it too ("(MP3)" /
// "(audio)"). Measured on this tree: window.__dlHistClean rebuilds every row with url / title / kind / t and drops codec, so a
// download made as m4a is shown as "MP3 - title" and exported as "title (MP3) - url" - the file is an .m4a.
//
// Mutation: drop the codec from the cleaned row and both reads go back to claiming MP3.
const assert = require('node:assert/strict');

require(__dirname + '/round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(800);
  await p.evaluate(() => {
    localStorage.setItem('vp-dl-hist', JSON.stringify([
      { url: 'https://vimeo.com/aac', title: 'Made as AAC', kind: 'mp3', codec: 'm4a', t: 1 },
      { url: 'https://vimeo.com/mp3', title: 'Made as MP3', kind: 'mp3', codec: 'mp3', t: 2 },
    ]));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  const rows = await p.evaluate(() => [...document.querySelectorAll('#dlHist li')].map(li => (li.textContent || '').trim()));
  console.log('panel ' + JSON.stringify(rows));
  assert.equal(rows.some(t => /^M4A - Made as AAC/.test(t)), true,
    'a download made as m4a is named m4a, not MP3: ' + JSON.stringify(rows));
  assert.equal(rows.some(t => /^MP3 - Made as MP3/.test(t)), true,
    'a download made as MP3 still says MP3: ' + JSON.stringify(rows));

  try { await p.context().grantPermissions(['clipboard-read', 'clipboard-write']); } catch (e) {}
  await p.evaluate(() => { const s = document.getElementById('dl'); if (s && s.classList.contains('sec-collapsed')) window.vpExpandSection('dl'); });
  await p.locator('#dlHistCopy').click();
  await p.waitForTimeout(600);
  const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  console.log('clip ' + JSON.stringify(clip));
  assert.equal(/\(M4A\)/.test(clip), true, 'the copied list names the codec the file was made in: ' + JSON.stringify(clip));

  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }).catch(() => null), p.locator('#dlHistTxtBtn').click()]);
  assert.ok(dl, 'the text-file export downloads');
  const text = require('node:fs').readFileSync(await dl.path(), 'utf8');
  console.log('file ' + JSON.stringify(text));
  assert.equal(/\(M4A\)/.test(text), true, 'the text file names the codec the file was made in: ' + JSON.stringify(text));
  assert.equal(/\(MP3\)/.test(text), true, 'and the MP3 row still says MP3: ' + JSON.stringify(text));
  console.log('PASS the history row and both exports name the codec');
}).catch(error => { console.error(error); process.exitCode = 1; });
