// Round 13696 (w17): the download queue row's own text follows the app's larger-text setting.
//
// Measured on the tip at 71a049e5 with a finished row painted: base then html.big-text, the row's kind label and file
// name stayed at 14 px and its status line at 13, while the Save and Remove chips inside the same row went 14 -> 17,
// because html.big-text .chip sizes them and nothing in the stylesheet mentions dl-q under html.big-text.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.addInitScript(() => { try { localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', '{}'); } catch (e) {} });
  await p.route('https://vp-downloader.onrender.com/**', async (r) => {
    const post = r.request().method() === 'POST';
    await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(post ? { id: 't1' } : { status: 'done', file: '/files/a1b2c3.mp4', name: 'a1b2c3.mp4', used: 'ok' }) });
  });
  await boot();
  await p.waitForTimeout(1200);
  await p.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
  await p.fill('#dlUrl', 'https://example.com/clip.mp4');
  await p.click('#dlQAllBtn');
  await p.waitForFunction(() => /Save/.test((document.getElementById('dlQ') || {}).textContent || ''), null, { timeout: 25000 }).catch((e) => { throw new Error('round13696-the-queue-rows-text-follows-the-larger-text-setting: the queue never showed a row with Save in it within its timeout - the state this guard measures below is that row\'s text, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.waitForTimeout(600);
  const read = () => p.evaluate(() => {
    const li = document.querySelector('#dlQ li');
    if (!li) return { missing: true };
    const fs = (el) => (el ? Math.round(parseFloat(getComputedStyle(el).fontSize) * 10) / 10 : null);
    const l = li.querySelector('.l'), bdi = li.querySelector('.l bdi'), st = li.querySelector('.st');
    const a = li.querySelector('a.chip'), x = li.querySelector('button.chip[data-qkind="remove"]');
    return { label: fs(l), name: fs(bdi), status: fs(st), save: fs(a), remove: fs(x),
      painted: !!li.getBoundingClientRect().height, width: Math.round(li.getBoundingClientRect().width),
      overflow: li.scrollWidth > li.clientWidth + 1 };
  });
  const base = await read();
  await p.evaluate(() => document.documentElement.classList.add('big-text'));
  await p.waitForTimeout(400);
  const big = await read();
  const problems = [];
  if (base.missing || big.missing) problems.push('no finished queue row was painted, so nothing was measured');
  else {
    if (!base.painted) problems.push('the queue row has no height');
    // the step the neighbours take under the same class: the queue head's label 11 -> 13 and the playlist card's 14 -> 16
    if (!(big.label - base.label >= 2)) problems.push('the row label did not follow the larger-text setting: ' + base.label + ' -> ' + big.label + ' px, and the step its neighbours take is +2');
    if (!(big.label === big.save)) problems.push('the row label and the Save chip in the same row disagree under the larger text: ' + big.label + ' vs ' + big.save + ' px, and at the default size they are both ' + base.label);
    if (!(base.label === base.save)) problems.push('the row label and its Save chip already disagree at the default size: ' + base.label + ' vs ' + base.save + ' px');
    if (!(big.name - base.name >= 2)) problems.push('the file name in the row did not follow the larger-text setting: ' + base.name + ' -> ' + big.name + ' px');
    if (!(big.status - base.status >= 2)) problems.push('the row status line did not follow the larger-text setting: ' + base.status + ' -> ' + big.status + ' px');
    if (!(big.save > base.save)) problems.push('the Save chip did not grow either, so this row measures nothing about the setting');
    if (big.overflow) problems.push('the row overflows its own box under the larger text at ' + big.width + ' px');
  }
  console.log('base ' + JSON.stringify(base));
  console.log('big  ' + JSON.stringify(big));
  if (problems.length) { console.error('FAIL - the queue row does not follow the larger-text setting:\n  ' + problems.join('\n  ')); process.exitCode = 1; return; }
  assert.deepEqual(errors, []);
  console.log('PASS the queue row label, file name and status line each follow the larger-text setting, the label lands on the same size as the chips in its own row, and the row does not overflow at this width.');
});
