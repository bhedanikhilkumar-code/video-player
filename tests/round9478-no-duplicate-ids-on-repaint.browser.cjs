// Round 9478 (w2): the sweep round 9477's fix asked for.
//
// Round 9477 found the print card appending its own <style id="round9116-print-labels"> inside its paint(), so
// every repaint added another element with that id. The question was whether the same shape - a node created
// with a fixed id on a repaint path - lives anywhere else. This test walks the repaint paths a person actually
// reaches: every panel opened, a file loaded, every card expanded, the app's language hooks run three times and
// a full language round-trip. At each step the whole document is checked for an id used twice.
//
// The sweep found none. The <style> elements created inside card blocks (r294-cap-css, r6108-rush-cap-css,
// lpHotCvs288, the dim layer) are created once by a block that runs at load, not on a repaint, and the cards
// that do rebuild their contents either create their nodes fresh each time (so the old ones leave the document)
// or guard on the id already existing.
//
// The detector checks itself first, by putting a duplicate into the page and watching it be reported, so a
// passing run means the page is clean rather than that the check looked at nothing.
const path = require('node:path'); // Round 9453: fixture paths are built from this directory
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();

  const dups = () => p.evaluate(() => {
    const seen = {}, out = [];
    document.querySelectorAll('[id]').forEach((el) => { seen[el.id] = (seen[el.id] || 0) + 1; });
    Object.keys(seen).forEach((id) => { if (seen[id] > 1) out.push(id + ' x' + seen[id]); });
    return out;
  });

  // The detector bites.
  const probe = await p.evaluate(() => {
    const a = document.createElement('span'); a.id = 'dupProbe9478';
    const b = document.createElement('span'); b.id = 'dupProbe9478';
    document.body.appendChild(a); document.body.appendChild(b);
    const seen = {}, out = [];
    document.querySelectorAll('[id]').forEach((el) => { seen[el.id] = (seen[el.id] || 0) + 1; });
    Object.keys(seen).forEach((id) => { if (seen[id] > 1) out.push(id); });
    a.remove(); b.remove();
    return out;
  });
  assert.ok(probe.indexOf('dupProbe9478') >= 0, 'the duplicate-id check reports a duplicate when there is one');

  // Every panel open.
  await p.evaluate(() => { document.querySelectorAll('section.collapsible.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); }); });
  await p.waitForTimeout(600);
  assert.deepEqual(await dups(), [], 'no id is used twice with every panel open');

  // A file loaded, which is what builds the player cards.
  await p.locator('#lpFile').setInputFiles(path.resolve(__dirname, 'round9192-dark-frame.mp4'));
  await p.waitForFunction(() => lpVideo.readyState >= 2);
  await p.waitForTimeout(800);
  assert.deepEqual(await dups(), [], 'no id is used twice after a file loads');

  // Every card expanded, then the app's own repaint hooks run three times over.
  await p.evaluate(() => { document.querySelectorAll('details:not([open])').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(800);
  assert.deepEqual(await dups(), [], 'no id is used twice with every card expanded');

  for (let i = 0; i < 3; i++) {
    await p.evaluate(() => { (window.__relang || []).forEach((f) => { try { f(); } catch (e) {} }); });
    await p.waitForTimeout(200);
  }
  assert.deepEqual(await dups(), [], 'no id is used twice after three repaints');

  // A full language round-trip, which is the repaint a person triggers most often.
  for (const lang of ['hi', 'gu', 'en']) {
    await p.evaluate((l) => {
      const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s));
      (window.__relang || []).forEach((f) => { try { f(); } catch (e) {} });
    }, lang);
    await p.waitForTimeout(250);
  }
  assert.deepEqual(await dups(), [], 'no id is used twice after a language round-trip');

  assert.deepEqual(errors, []);
  console.log('PASS no element in the page shares its id with another, through every repaint path a person reaches');
}).catch((e) => { console.error(e); process.exitCode = 1; });
