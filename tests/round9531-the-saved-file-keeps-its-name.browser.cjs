// Round 9531 (w2): the file a person saves is named after the file it came from.
//
// Every save from the workbench was edited-subtitles.vtt, so two different subtitle files landed in the same downloads
// folder under one name and the browser had to write "edited-subtitles (1).vtt". Measured before this: cues9527.vtt
// saved as edited-subtitles.vtt, and a 17500-cue file saved as edited-subtitles.vtt as well.
//
// The saved name is now the source name with "-edited" on it, computed once and used for both the download and the
// message so the two cannot drift. It is cleaned before use - path separators, characters a filesystem refuses and
// control characters become spaces, leading dots go, and the base is capped at 80 characters so a long source name
// cannot be truncated into a different name by the filesystem - and edited-subtitles.vtt stays as the fallback for a
// file with no name.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

// The awkward names are made here rather than committed: a file named with leading dots and a 130-character one do not
// belong in the repository, and the point is what the app does with the name, not where the file lives.
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'round9531-'));
const LONG = 'long name with spaces and a very long tail 0123456789 0123456789 0123456789 0123456789 0123456789 0123456789 0123456789.vtt';
const CUES = fs.readFileSync(path.join(__dirname, 'cues9527.vtt'), 'utf8');
for (const n of ['cues9527.vtt', '..dots and colons 12-30.vtt', LONG]) fs.writeFileSync(path.join(DIR, n), CUES);

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => {
    document.querySelectorAll('.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); });
    const c = document.getElementById('transcriptCard261'); if (c) c.open = true;
    const e = document.getElementById('subtitleEdit262'); if (e) e.open = true;
  });
  await p.waitForTimeout(700);

  const msg = () => p.evaluate(() => ((document.getElementById('edMsg262') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  const saveWith = async (file) => {
    await p.locator('#trFile261').setInputFiles(path.join(DIR, file));
    await p.waitForTimeout(1200);
    let name = null;
    const onDl = (d) => { name = d.suggestedFilename(); };
    p.on('download', onDl);
    await p.evaluate(() => { const b = document.getElementById('edExport262'); if (b) b.click(); });
    await p.waitForTimeout(1200);
    p.off('download', onDl);
    return { name: name, msg: await msg() };
  };

  const plain = await saveWith('cues9527.vtt');
  assert.equal(plain.name, 'cues9527-edited.vtt', 'a plain name keeps itself and gains -edited');
  assert.ok(plain.msg.indexOf('cues9527-edited.vtt') >= 0, 'and the message names the same file ("' + plain.msg + '")');

  const dotted = await saveWith('..dots and colons 12-30.vtt');
  assert.equal(dotted.name, 'dots and colons 12-30-edited.vtt', 'leading dots go, the rest of the name stays');

  const long = await saveWith(LONG);
  assert.ok(long.name.length <= 100, 'a long source name is capped (' + long.name.length + ' characters)');
  assert.ok(/-edited\.vtt$/.test(long.name), 'and still ends in -edited.vtt ("' + long.name + '")');
  assert.ok(long.name.indexOf('/') < 0 && long.name.indexOf('\\') < 0, 'no path separator survives');
  assert.ok(long.msg.indexOf(long.name) >= 0, 'the message names the file that was written');

  assert.deepEqual(errors, []);
  console.log('PASS the saved file is named after the file it came from, cleaned and capped');
}).catch((e) => { console.error(e); process.exitCode = 1; });
