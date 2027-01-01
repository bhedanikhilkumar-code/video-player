// Round 9100: the lists batch of the finder-coverage work. Twenty-two sort and list buttons print their own words
// and their finder rows carried other words, so typing what the chip says found nothing - "Sort by rating" against
// "Sort favourites by rating", "Save as text file" against "Save continue watching as a text file", "Copy list"
// against "Copy the continue watching list", and the same shape on nineteen more.
//
// The words are read off the page, not written into the test, so a chip renamed later fails here until its row
// follows. Every id below is a button, chip or link: rows whose target is a card or a section are not in this list,
// because a container's own words are not a label anyone types.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const IDS = [
  'laterArchBtn388',
  'histSortRateBtn323',
  'favSortRateBtn323',
  'sortRateQueueBtn',
  'favSortPlaysBtn',
  'sortPlaysQueueBtn',
  'laterSortRateBtn',
  'laterSortPlaysBtn',
  'histSortPlaysBtn',
  'favSortAzBtn',
  'laterSortAzBtn',
  'libCopyBackup',
  'plImportBtn',
  'statsPngBtn',
  'histKeepBtn',
  'qMixRestBtn',
  'plSurpriseBtn',
  'contTxtBtn',
  'contCopyBtn',
  'queueToFavBtn',
  'statsCsvBtn',
  'sortChanQueueBtn294',
  'reverseQueueBtn',
  'sortLenQueueBtn',
  'sortAzQueueBtn',
  'favPlBtn',
  'laterPlBtn',
  'histPlBtn',
  'histDoneBtn',
  'libExpOne324',
  'laterSortLenBtn',
  'favSortLenBtn'
  ];
  await boot();
  await p.waitForTimeout(900);
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  await p.keyboard.press('Control+k');
  await p.waitForFunction(() => { const i = document.getElementById('vpPalIn'); return i && i.offsetParent !== null; }, null, { timeout: 10000 });

  const out = await p.evaluate((ids) => {
    const i = document.getElementById('vpPalIn');
    const bad = [], absent = [];
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) { absent.push(id); return; }
      const printed = (el.textContent || '').replace(/\s+/g, ' ').trim();
      const aria = (el.getAttribute('aria-label') || '').trim();
      // The announced name is the part before the description the app appends after " - ", and a chip's printed
      // label may open with a symbol ("📥 Archived"). Both are normalised the way a person would type them.
      const words = (x) => x.split(' - ')[0].replace(/^[^A-Za-z0-9]+/, '').trim();
      const queries = [words(printed), words(aria)].filter((x, n, a) => x && a.indexOf(x) === n);
      const misses = queries.filter((q) => {
        i.value = q; i.dispatchEvent(new Event('input', { bubbles: true }));
        return ![...document.querySelectorAll('.vp-pal-item')].some((d) => d.getAttribute('data-key') === 'feat:#' + id);
      });
      if (misses.length) bad.push({ id, printed, aria, misses });
    });
    return { bad, absent, count: ids.length };
  }, IDS);

  assert.deepEqual(out.absent, [], 'every chip this round touched is still on the page (' + JSON.stringify(out.absent) + ')');
  assert.deepEqual(out.bad, [], 'every chip answers to the words it prints or announces (' + JSON.stringify(out.bad) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS ' + out.count + ' list and sort chips are findable by the words they print or announce');
}).catch((e) => { console.error(e); process.exitCode = 1; });
