// Round 9269: one way to read a note.
//
// Since round 9263 notes queue - one at a time, each for its own time, in the order they were painted - so a pin
// that waits for "a note to be showing" and then reads it can read the note painted before its own. That has
// already happened twice: round5949 read the language chip's answer instead of the nothing-to-save answer, and
// round8818 read the queue's "Added 1 video" instead of the drill's sentence. Both stood red on main for a defect
// they could not see, and neither was a product fault.
//
// A pin that reads a note's words waits for its own words. The timeout names the pattern it waited for and the
// note that was on screen instead, so the next note change fails loudly instead of quietly reading somebody
// else's sentence.
const waitForNote = async (p, pattern, ms = 20000) => {
  const src = pattern instanceof RegExp ? pattern.source : String(pattern);
  const flags = pattern instanceof RegExp ? pattern.flags : '';
  try {
    await p.waitForFunction(({ src, flags }) => {
      const el = document.getElementById('vpToast');
      if (!el || !el.classList.contains('show')) return false;
      return new RegExp(src, flags).test((el.textContent || '').replace(/\s+/g, ' ').trim());
    }, { src, flags }, { timeout: ms });
  } catch (e) {
    const seen = await p.evaluate(() => {
      const el = document.getElementById('vpToast');
      return el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '';
    }).catch(() => '');
    throw new Error('the note matching ' + String(pattern) + ' never appeared within ' + ms + 'ms; the note on screen says ' + JSON.stringify(seen));
  }
  return p.evaluate(() => (document.getElementById('vpToast').textContent || '').replace(/\s+/g, ' ').trim());
};

module.exports = { waitForNote };
