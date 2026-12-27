#!/usr/bin/env python3
"""Round 12754 (w3-storage): the two break stores are named on the storage card, and classified as this-device-only.

Three guards were red on the tip for one cause: vp-breakwatch.v1 (the watching counted since the last break,
round 10738) and vp-break301.v1 (the end time of a break running right now, round 10757) were written by the page
after the four lists that carry a store had been written.

  round9195  every store the reset clears has a name on the storage check card   - red on vp-breakwatch.v1
  round9487  every store is carried by the backup or listed as device-only       - red on both
  round8269  Reset all settings clears no store a restore cannot bring back      - red on vp-breakwatch.v1

Neither store should ride the backup, and this is the same reasoning vp-sleep-end.v1 already carries: the watching
is a count for this sitting (the app itself drops it after ten minutes away), and the break's end is an absolute
time on this device's clock. So they are named on the card and listed as device-only, with their reasons, rather
than carried to a new phone as a sitting that never happened there.

Idempotent: every edit checks for the fact it adds and skips if it is already there.
"""
import glob
import sys

EDITS = 0


def read(path):
    with open(path, encoding='utf-8') as fh:
        return fh.read()


def write(path, text):
    with open(path, 'w', encoding='utf-8') as fh:
        fh.write(text)


def replace_once(path, old, new, what):
    global EDITS
    text = read(path)
    if new in text:
        print('apply: %s already applied in %s' % (what, path))
        return
    if text.count(old) != 1:
        sys.exit('apply: %s is not where this round expects it (%d) in %s' % (what, text.count(old), path))
    write(path, text.replace(old, new, 1))
    EDITS += 1
    print('apply: %s in %s' % (what, path))


bundles = sorted(glob.glob('app-1.*.js'))
if len(bundles) != 1:
    sys.exit('apply: expected one app-1 bundle, found %r' % (bundles,))
bundle = bundles[0]

# 1. The names the storage check card and the Manage app storage card paint from.
replace_once(
    bundle,
    '"vp-remind517.v1": "Reminder report", "vp-sleep-clock.v1": "Sleep timer" };',
    '"vp-remind517.v1": "Reminder report", "vp-sleep-clock.v1": "Sleep timer",\n'
    '      // Round 12754 (w3-storage): the two stores the break reminder keeps were written by the page and named\n'
    '      // nowhere, so the one card that shows a person what is stored listed them as "Other data (vp-...)".\n'
    '      "vp-breakwatch.v1": "Break reminder count", "vp-break301.v1": "Break in progress" };',
    'the two break stores named on the cards',
)

# 2. Their rows, so a Hindi or Gujarati page reads them in its own words (round 9196's rule).
replace_once(
    bundle,
    '    "Sleep timer": ["\u0938\u094d\u0932\u0940\u092a \u091f\u093e\u0907\u092e\u0930", "\u0ab8\u0acd\u0ab2\u0ac0\u0aaa \u0a9f\u0abe\u0a87\u0aae\u0ab0"]\n  });',
    '    "Sleep timer": ["\u0938\u094d\u0932\u0940\u092a \u091f\u093e\u0907\u092e\u0930", "\u0ab8\u0acd\u0ab2\u0ac0\u0aaa \u0a9f\u0abe\u0a87\u0aae\u0ab0"],\n'
    '    "Break reminder count": ["\u092c\u094d\u0930\u0947\u0915 \u092f\u093e\u0926 \u0926\u093f\u0932\u093e\u0928\u0947 \u0915\u0940 \u0917\u093f\u0928\u0924\u0940", "\u0aac\u0acd\u0ab0\u0ac7\u0a95 \u0aaf\u0abe\u0aa6 \u0a95\u0ab0\u0abe\u0ab5\u0ab5\u0abe\u0aa8\u0ac0 \u0a97\u0aa3\u0aa4\u0ab0\u0ac0"],\n'
    '    "Break in progress": ["\u092c\u094d\u0930\u0947\u0915 \u091a\u0932 \u0930\u0939\u093e \u0939\u0948", "\u0aac\u0acd\u0ab0\u0ac7\u0a95 \u0a9a\u0abe\u0ab2\u0ac1 \u0a9b\u0ac7"]\n  });',
    'the two names translated',
)

# 3. round9487's device-only list: both stores, each with the reason it stays on this device.
replace_once(
    'tests/round9487-stores-classified.test.cjs',
    "  'vp-dl-queue.v1': 'the download queue this device was still working through, kept so a reload can put the rows back as waiting - the tasks behind them belong to this device\\'s session and expire in fifteen minutes, so another device or a restore would only get rows it cannot run'\n};",
    "  'vp-dl-queue.v1': 'the download queue this device was still working through, kept so a reload can put the rows back as waiting - the tasks behind them belong to this device\\'s session and expire in fifteen minutes, so another device or a restore would only get rows it cannot run',\n"
    "  // Round 12754 (w3-storage): both are about a sitting on this device, the way vp-sleep-end.v1 is.\n"
    "  'vp-breakwatch.v1': 'the watching counted since the last break in this sitting - the app itself drops it after ten minutes away, and it means nothing on another device',\n"
    "  'vp-break301.v1': 'the end time of a break running right now, measured against this device\\'s clock'\n};",
    'the two break stores listed as device-only',
)

# 4. round8269's corpus: the watching store is cleared by Reset all settings on purpose, like the sleep timer's end.
replace_once(
    'tests/round8269-every-reset-setting-rides-the-backup.test.cjs',
    "  'vp-dl-url': 'the last download link, cleared on reset and deliberately not restored',\n};",
    "  'vp-dl-url': 'the last download link, cleared on reset and deliberately not restored',\n"
    "  'vp-breakwatch.v1': 'the watching counted since the last break in this sitting, cleared on reset and deliberately not restored - it is a count for this device, not data to carry',\n};",
    'the watching store exempted from the reset-versus-backup scan',
)

print('apply: %d edit(s) made' % EDITS)
