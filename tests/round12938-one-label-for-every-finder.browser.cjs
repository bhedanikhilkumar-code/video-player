// Round 12938 (w11): one label for every finder, so each searches the name it shows.
//
// Four find cards each search one store and show every hit as "name - time text". The name is the video's title, or
// "Video <id>" when the app has no title for it. The moments finder and the timed-notes finder searched the title alone
// (repaired one at a time in 12934 and 12935); the notes finder searched the note text alone, so neither the title nor the
// id its rows display could find a row. Three places each remembering the rule is what this round ends: the label lives in
// one helper now and all three cards match against it. The global finder (round 388) already searched this label and is
// deliberately untouched.
//
// One guard for the three cards, not three guards: each card is asked the same three questions - the words it holds, the
// title a row shows, and the id a row shows when the title is unknown - so a fourth card added later inherits the rule or
// fails this test.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

const A = 'dQw4w9WgXcQ';
const C = 'zzz111yyy22';

const CARDS = [
  { name: 'moments', inp: 'markFindIn', out: 'markFindOut', msg: 'markFindMsg' },
  { name: 'timed notes', inp: 'tnoteFindIn383', out: 'tnoteFindOut383', msg: 'tnoteFindMsg383' },
  { name: 'notes', inp: 'noteFindIn', out: 'noteFindOut', msg: 'noteFindMsg' },
];

test(async ({ p, boot }) => {
  await p.evaluate(([A, C]) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [{ id: A, title: 'Known video', at: Date.now() }] }));
    localStorage.setItem('vp-marks.v1', JSON.stringify({ [A]: [{ t: 5, name: 'chorus one' }], [C]: [{ t: 7, name: 'chorus other' }] }));
    localStorage.setItem('vp-tnotes306.v1', JSON.stringify({ [A]: [{ t: 20, x: 'chorus line' }], [C]: [{ t: 9, x: 'chorus other line' }] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ [A]: 'a chorus note', [C]: 'a chorus other note' }));
  }, [A, C]);
  await boot();

  const search = async (card, q) => {
    await p.evaluate(([inp, q]) => {
      const i = document.getElementById(inp);
      i.value = q;
      i.dispatchEvent(new Event('input', { bubbles: true }));
    }, [card.inp, q]);
    await p.waitForTimeout(700);
    return p.evaluate(([out, msg]) => {
      const o = document.getElementById(out), m = document.getElementById(msg);
      const rows = o ? Array.from(o.querySelectorAll('button')).map((b) => (b.textContent || '').replace(/\s+/g, ' ').trim()) : [];
      return { msg: m ? (m.textContent || '').trim() : '', rows };
    }, [card.out, card.msg]);
  };

  for (const card of CARDS) {
    const words = await search(card, 'chorus');
    assert.equal(words.rows.length, 2, card.name + ': the word in both stores is found twice: ' + JSON.stringify(words));

    const byTitle = await search(card, 'Known');
    assert.equal(byTitle.rows.length, 1, card.name + ': the title a row shows finds that row: ' + JSON.stringify(byTitle));
    assert.notEqual(byTitle.rows[0].indexOf('Known video'), -1, card.name + ': and it is the row showing that title: ' + JSON.stringify(byTitle.rows[0]));

    const byId = await search(card, C);
    assert.equal(byId.rows.length, 1, card.name + ': the id a row shows, when the app has no title, finds that row: ' + JSON.stringify(byId));
    assert.notEqual(byId.rows[0].indexOf(C), -1, card.name + ': and it is the row showing that id: ' + JSON.stringify(byId.rows[0]));
    assert.notEqual(byId.rows[0].indexOf(' - '), -1, card.name + ': the row still carries its time or text after the name: ' + JSON.stringify(byId.rows[0]));
  }

  console.log('PASS all three cards answer by words, title and id');
}).catch((e) => { console.error(e); process.exitCode = 1; });
