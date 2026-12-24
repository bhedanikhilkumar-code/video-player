const R = '/home/sandbox/w19land/tests/';
require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  const DAY = 86400000, now = Date.now();
  const item = (id, title) => ({ id, url: 'https://vimeo.com/' + id, title });
  const bin = [
    { list: 'favs', at: now - 3 * DAY, item: item('AAAAAAAAAAA', 'Same title here') },
    { list: 'later', at: now - 5 * DAY, item: item('BBBBBBBBBBB', 'Same title here') },
  ];
  await p.addInitScript(([k, v]) => { try { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }, ['vp-bin.v1', bin]);
  await boot();
  await p.waitForTimeout(1400);
  // B: the bin rows' Restore chips
  await p.evaluate(() => { const b = document.getElementById('binBtn'); if (b) b.click(); });
  await p.waitForTimeout(400);
  const binInfo = await p.evaluate(() => {
    const rows = [...document.querySelectorAll('#binList .bin-row')];
    return rows.map(r => ({
      title: (r.querySelector('bdi') || {}).textContent || '',
      chips: [...r.querySelectorAll('button')].map(b => ({ text: (b.textContent || '').trim(), label: b.getAttribute('aria-label') || '', title: b.getAttribute('title') || '' })),
    }));
  });
  const labels = binInfo.map(r => r.chips.map(c => c.label));
  const flat = labels.flat();
  console.log('BIN', JSON.stringify(binInfo));
  if (new Set(flat).size !== flat.length) { const e = new Error('two rows with the same title carry different Restore names: ' + JSON.stringify(flat)); e.name='AssertionError'; throw e; }
  if (!flat.every(l => /Favourites|Watch later/.test(l))) { const e = new Error('and each name says which list it goes back to: ' + JSON.stringify(flat)); e.name='AssertionError'; throw e; }
  console.log('PASS two bin rows with the same title carry different Restore names, each naming its list');
  console.log('the bin names each Restore chip for the list it goes back to');
  // A: the downloader status line and error box live regions
  const live = await p.evaluate(() => {
    const pick = (id) => { const el = document.getElementById(id); if (!el) return null;
      return { id, role: el.getAttribute('role') || '', live: el.getAttribute('aria-live') || '', atomic: el.getAttribute('aria-atomic') || '' }; };
    return [pick('dlStatus'), pick('dlError'), pick('dlWake')].filter(Boolean);
  });
  console.log('LIVE', JSON.stringify(live));
  console.log('THREE-OK');
});
