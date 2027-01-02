# Round 8785 (w6): the 8773 guard arms the refusal as a latch, proves the app attempted the refused write, and expects
# the one long sentence said once. Its one-shot count was spent by an earlier save before the click, so the removal
# landed and the guard waited for a refusal that never happened - an intermittent that read as a silent app. Its third
# scenario also never ran: the playlist save needs a name in #plName, and without one it wrote nothing and the old wait
# matched a leftover toast.
# Test: tests/round8773-a-refused-library-write-leaves-the-lists-as-they-were.browser.cjs
BASEFILE_0 = "tests/round8773-a-refused-library-write-leaves-the-lists-as-they-were.browser.cjs e8616ca1085324a554c037ff6c1da35de6b33aa10a77c08267aaa624c945d715"
# Removed lines, verbatim:
#       window.__refuseLib = 0;
#         if (k === 'vp-library.v1' && window.__refuseLib > 0) { window.__refuseLib--; throw new DOMException('quota', 'QuotaExceededError'); }
#     const refusedSentence = () => p.waitForFunction(() => {
#       const t = document.getElementById('vpToast');
#       const txt = t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
#       return /could not save/i.test(txt) ? txt : null;
#     }, null, { timeout: 8000 }).then((h) => h.jsonValue());
#     const arm = () => p.evaluate(() => { window.__refuseLib = 1; const t = document.getElementById('vpToast'); if (t) { t.textContent = ''; t.classList.remove('show'); } });
#     await refusedSentence();
#     await p.evaluate(() => { const b = document.getElementById('plSaveBtn'); if (b) { b.scrollIntoView({ block: 'center' }); b.click(); } });
