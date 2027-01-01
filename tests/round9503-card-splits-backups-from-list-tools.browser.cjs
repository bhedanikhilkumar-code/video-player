// Round 9503 (w2): one chip list held two kinds of thing.
//
// After the labels said what they do, the card was nine chips in a row: Export, copy, import and check are backups;
// Find dead videos, Spoiler-free and Gallery view are things done to the lists themselves, not to a backup. Read as
// a list they were all the same kind of thing, so the card now says which is which with one small heading rather
// than a word added to any label - and the backup chips keep their place directly under the line that explains them.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  for (const [lang, heading] of [['en', 'List tools'], ['hi', 'लिस्ट के औज़ार'], ['gu', 'યાદીના સાધનો']]) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(500);
    const st = await p.evaluate(() => {
      const head = document.getElementById('listToolsLead9503');
      const tools = document.getElementById('listToolsRow9503');
      const lead = document.getElementById('backupLead9499');
      const backup = document.getElementById('libExport');
      const where = (id) => { const e = document.getElementById(id); if (!e) return 'absent'; const row = e.closest('.lib-tools'); return row ? row.id || '(unnamed row)' : 'no row'; };
      return {
        head: head ? head.textContent.replace(/\s+/g, ' ').trim() : '',
        headVisible: !!(head && head.offsetParent !== null),
        toolsId: tools ? tools.id : '',
        inTools: ['deadChkBtn328', 'spoilerBtn', 'galBtn288'].map(where),
        backupIn: ['libExport', 'libExpSet289', 'libCopyBackup', 'libImport', 'libCheck'].map(where),
        // the lead line must sit above the backup chips, and the heading above the tools row
        leadBeforeBackup: !!(lead && backup && (lead.compareDocumentPosition(backup) & Node.DOCUMENT_POSITION_FOLLOWING) > 0),
        headBeforeTools: !!(head && tools && (head.compareDocumentPosition(tools) & Node.DOCUMENT_POSITION_FOLLOWING) > 0),
        toolsAfterBackup: !!(backup && tools && (backup.compareDocumentPosition(tools) & Node.DOCUMENT_POSITION_FOLLOWING) > 0),
      };
    });
    // The disagreement this round is about: the list tools had no heading of their own.
    assert.ok(st.head, lang + ': the list tools have a heading of their own');
    assert.ok(st.headVisible, lang + ': the heading is on screen');
    assert.equal(st.head, heading, lang + ': the heading reads "' + heading + '" (' + st.head + ')');
    assert.deepEqual(st.inTools, ['listToolsRow9503', 'listToolsRow9503', 'listToolsRow9503'], lang + ': the three list tools are in their own row (' + st.inTools.join(',') + ')');
    for (const where of st.backupIn) assert.notEqual(where, 'listToolsRow9503', lang + ': no backup chip was dragged into the list tools (' + where + ')');
    assert.ok(st.leadBeforeBackup, lang + ': the lead line still sits above the backup chips');
    assert.ok(st.headBeforeTools && st.toolsAfterBackup, lang + ': the heading comes after the backups and before the list tools');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the card splits its backup chips from its list tools, in all three languages');
}).catch((e) => { console.error(e); process.exitCode = 1; });
