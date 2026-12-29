// Round 9499 (w2): the "Your videos" card opened with nine buttons and never said what a backup is.
//
// Read cold by someone who has never backed anything up: heading "Your videos", then Export backup, Export settings
// only, Export this list, Copy backup, Import backup, Check backup, Find dead videos, Spoiler-free, Gallery view -
// six of them about a word the card never explains, and the one line that says where you stand ("No backup yet.")
// comes after the row you are meant to act on. The pairs a person would confuse are Export backup against Copy
// backup (same backup, file or clipboard) and Export backup against Export settings only (what is left out).
//
// The card now explains itself first: one line above the buttons saying what a backup holds and which two buttons
// save and restore it. This test holds that line to the backup the app really writes - it exports one, reads the
// file, and requires the things the line names to be in it.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  for (const lang of ['en', 'hi', 'gu']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(400);

    const card = await p.evaluate(() => {
      const heading = document.getElementById('libHeading');
      const lead = document.getElementById('backupLead9499');
      const firstChip = document.getElementById('libExport');
      const order = lead && firstChip ? (lead.compareDocumentPosition(firstChip) & Node.DOCUMENT_POSITION_FOLLOWING) > 0 : false;
      return {
        lead: lead ? lead.textContent.replace(/\s+/g, ' ').trim() : '',
        afterHeading: !!(lead && heading && (heading.compareDocumentPosition(lead) & Node.DOCUMENT_POSITION_FOLLOWING) > 0),
        beforeButtons: order,
        labels: {
          exp: (document.getElementById('libExport') || {}).textContent.replace(/\s+/g, ' ').trim(),
          imp: (document.getElementById('libImport') || {}).textContent.replace(/\s+/g, ' ').trim(),
        },
      };
    });
    // The disagreement this round is about: the card went straight from its heading to the buttons.
    assert.ok(card.lead, lang + ': the card says what a backup is before the buttons');
    assert.ok(card.afterHeading && card.beforeButtons, lang + ': and the line sits between the heading and the first button');
    const words = { en: [/queue/i, /favourites/i, /playlists/i, /settings/i], hi: [/कतार/, /पसंदीदा/, /प्लेलिस्ट/, /सेटिंग्स/], gu: [/કતાર/, /મનપસંદ/, /પ્લેલિસ્ટ/, /સેટિંગ્સ/] }[lang];
    for (const w of words) assert.ok(w.test(card.lead), lang + ': the line names ' + w + ' (' + card.lead + ')');
    assert.ok(card.lead.indexOf(card.labels.exp) >= 0, lang + ': it names the Export button as "' + card.labels.exp + '" (' + card.lead + ')');
    assert.ok(card.lead.indexOf(card.labels.imp) >= 0, lang + ': it names the Import button as "' + card.labels.imp + '" (' + card.lead + ')');
  }

  // The line is only true if the backup really holds those things. Export one and read it.
  await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'en'; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, 'en');
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(400);
  await p.evaluate(() => { document.getElementById('linkInput').value = 'https://youtu.be/dQw4w9WgXcQ'; document.getElementById('queueBtn').click(); });
  await p.waitForTimeout(400);
  const [download] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.locator('#libExport').click()]);
  const file = await download.path();
  const fs = require('node:fs');
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const key of ['queue', 'favourites', 'playlists', 'settings']) {
    assert.ok(key in data, 'the backup the card describes really carries "' + key + '" (keys: ' + Object.keys(data).join(',') + ')');
  }
  assert.ok(Array.isArray(data.queue) && data.queue.length === 1, 'and the queued video is in it (' + JSON.stringify(data.queue) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the backup card explains itself before its buttons, and the backup holds what it names');
}).catch((e) => { console.error(e); process.exitCode = 1; });
