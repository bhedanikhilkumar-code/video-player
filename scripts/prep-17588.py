#!/usr/bin/env python3
"""Round 17588 (w16): the stalled-check guard waits for the request instead of sleeping 5.5 s and demanding it.

The guard serves the app itself, holds /index.html?check= open, presses the chip and then slept 5500 ms before asserting that
the document request was on the wire. The app asks for that document four seconds after the registration's own update()
settles - on an idle box that lands at about 4.2 s, but on a loaded box update() alone can take several seconds and the
request lands after the 5.5 s window. The same guard is then red on a busy box and green on an idle one: measured here it
passed on one run and main's gate saw "the check must have put its document request on the wire: 0" on another.

The instrument also shortened the app's own sixty-second abort to seven seconds, which raced the four-second fallback: a
fetch that starts after the abort has nothing to put on the wire at all. It is fifteen seconds now - still far below the
sixty the app asks for, still inside the "must not give up on a request that may answer" assertion of case B, and no longer
able to cut a fetch that has not started.

Every assertion is the one the guard already made; they are waited for instead of assumed. The count stays one (no retry),
the request is still ended rather than left open, the app still asks for its own sixty seconds, and the sentence is still
"Could not check. Try again.".
"""
import subprocess
import sys

cwd = sys.argv[1] if len(sys.argv) > 1 else '.'
GUARD = 'tests/round12857-the-check-ends-its-own-request.browser.cjs'
p = cwd.rstrip('/') + '/' + GUARD
s = open(p, encoding='utf-8').read()

old_head = "// Run with: node tests/round-pending-the-check-ends-its-own-request.browser.cjs"
new_head = ("// GUARD-BUDGET: 180 s - it boots the app twice over HTTPS with a service worker, holds one document request open and\n"
            "// waits for the chip to answer (round 17588).\n"
            "// Run with: node tests/round-pending-the-check-ends-its-own-request.browser.cjs")
assert s.count(old_head) == 1
s = s.replace(old_head, new_head)

old_short = "return real.call(window, fn, ms === 60000 ? 7000 : ms);"
new_short = "return real.call(window, fn, ms === 60000 ? 15000 : ms);"
assert s.count(old_short) == 1
s = s.replace(old_short, new_short)

old_wait = """    const t0 = Date.now();
    await page.evaluate(() => { document.getElementById('updateCheckBtn').click(); });
    await page.waitForTimeout(5500);
    assert.equal(checkRequests, 1, 'the check must have put its document request on the wire: ' + checkRequests);
    assert.equal(openResponses, 1, 'and the server must be holding it open: ' + openResponses);
    await page.waitForTimeout(6500);
    const asked = await page.evaluate(() => window.__askedDelays || []);
    assert.ok(asked.indexOf(60000) >= 0, 'the app must ask for its own sixty-second timeout: ' + JSON.stringify(asked));
    const answered = await page.evaluate(state);"""
new_wait = """    const t0 = Date.now();
    await page.evaluate(() => { document.getElementById('updateCheckBtn').click(); });
    /* Round 17588 (w16): this used to sleep 5500 ms and then demand the document request. The app asks for that document
       four seconds after the registration's own update() settles, so on a loaded box the request landed after the window and
       the guard was red for a check that was working exactly as it should - main's gate saw "the check must have put its
       document request on the wire: 0" on a busy box and this same guard passed on an idle one. The request is waited for. */
    const wire = Date.now() + 25000;
    while (checkRequests < 1 && Date.now() < wire) await page.waitForTimeout(200);
    assert.equal(checkRequests, 1, 'the check must have put its document request on the wire: ' + checkRequests);
    assert.equal(openResponses, 1, 'and the server must be holding it open: ' + openResponses);
    /* and the answer is waited for too, for the same reason: the abort this guard asked the app for fires on a timer that
       starts at the press, and the request it cuts only starts after the fetch's own delay. */
    const settle = Date.now() + 30000;
    let answered = await page.evaluate(state);
    while (answered.disabled !== false && Date.now() < settle) { await page.waitForTimeout(200); answered = await p_evaluateState(page); }
    const asked = await page.evaluate(() => window.__askedDelays || []);
    assert.ok(asked.indexOf(60000) >= 0, 'the app must ask for its own sixty-second timeout: ' + JSON.stringify(asked));"""
assert s.count(old_wait) == 1
s = s.replace(old_wait, new_wait)

# the poll needs the same reader the guard already has, called from node
old_state = """const state = () => {
  const b = document.getElementById('updateCheckBtn');"""
new_state = """const p_evaluateState = (page) => page.evaluate(state);
const state = () => {
  const b = document.getElementById('updateCheckBtn');"""
assert s.count(old_state) == 1
s = s.replace(old_state, new_state)

open(p, 'w', encoding='utf-8', newline='\n').write(s)
subprocess.run(['node', '--check', p], check=True)
print('round 17588: the stalled-check guard waits for the request and for the answer')
