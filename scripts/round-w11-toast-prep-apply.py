#!/usr/bin/env python3
# w11 toast guard (number sed'd at landing): the toast-queue guard measured the page's own Low-end offer as missing probes.
# It fires five notes and reads #vpToast for 6.4 s, but the page raises a Low-end mode offer at load with a 12 s life, so
# every probe queued behind it and the guard saw nothing. The queue is right - with a clear element the probes arrive as
# documented - so the fix is in the guard. Prep rule (main): assert the target in the file before changing it, and refuse.
import sys

GUARD = 'tests/round10273-the-toast-queue-drops-and-counts.browser.cjs'
OLD_INIT = "localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });"
NEW_INIT = "localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true })); });"
OLD_READ = """    const read = () => p.evaluate(() => ((document.querySelector('#vpToast') || {}).textContent || '').trim());"""
NEW_READ = """    const read = () => p.evaluate(() => ((document.querySelector('#vpToast') || {}).textContent || '').trim());
    // Round 14018 (w11): the page raises its own notes at load - the Low-end mode offer sits in the toast for 12 s - and a
    // quiet queue is what this test measures the ordering of. Wait for the element to be clear before firing the probes,
    // so a startup note is not read as a missing probe. lowFxHinted above keeps the offer from being raised again.
    for (let i = 0; i < 40 && (await read()) !== ''; i++) await p.waitForTimeout(500);
    assert.equal(await read(), '', 'the toast is clear before the probes are fired');"""


def main():
    try:
        src = open(GUARD, encoding='utf8').read()
    except OSError:
        print('apply: ' + GUARD + ' is not in the tree')
        return 2
    if 'lowFxHinted: true' in src:
        print('apply: the guard already suppresses the offer')
        return 0
    for label, needle in (('the init prefs', OLD_INIT), ('the read helper', OLD_READ)):
        if src.count(needle) != 1:
            print('apply: REFUSED - ' + label + ' is not in ' + GUARD + ' exactly once (' + str(src.count(needle)) + ')')
            return 3
        print('apply: target found: ' + needle.strip()[:70])
    src = src.replace(OLD_INIT, NEW_INIT).replace(OLD_READ, NEW_READ)
    open(GUARD, 'w', encoding='utf8').write(src)
    print('apply: the toast guard waits for a clear element and suppresses the Low-end offer')
    return 0


if __name__ == '__main__':
    sys.exit(main())
