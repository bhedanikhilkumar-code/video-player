#!/usr/bin/env python3
"""Round 16222 (w12): round8751 writes its own device file instead of reading one nobody writes."""
import subprocess, sys
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()

GUARD = root / 'tests/round8751-the-dock-stays-while-the-player-is-away.browser.cjs'
s = GUARD.read_text(encoding='utf8')
OLD = "const VIDEO = process.env.VP_VIDEO || '/tmp/fix8737.mp4';"
NEW = """// The device file this guard needs. It used to read '/tmp/fix8737.mp4', a file another round left on one box: on main
// nobody writes it, so the guard died with a bare ENOENT before it measured anything. It carries its own one-second
// 32x32 video now, writes it beside the other temporary files and removes it when it is done.
const FIXTURE = path.join(os.tmpdir(), 'round8751-dock-fixture.mp4');
const FIXTURE_B64 = (
  __B64__
);
function writeFixture() {
  try {
    fs.writeFileSync(FIXTURE, Buffer.from(FIXTURE_B64, 'base64'));
  } catch (e) {
    console.error('FAIL round8751: the guard could not write its own video fixture at ' + FIXTURE + ' (' + e.message + ').'
      + ' The dock cannot be measured without a device file, so this is a missing fixture and not a red about the app.');
    process.exit(1);
  }
  if (!fs.existsSync(FIXTURE) || fs.statSync(FIXTURE).size === 0) {
    console.error('FAIL round8751: the video fixture ' + FIXTURE + ' is missing or empty after it was written, so this guard'
      + ' cannot measure the dock. That is a missing fixture, not a red about the app.');
    process.exit(1);
  }
}
writeFixture();
const VIDEO = process.env.VP_VIDEO || FIXTURE;
const OWN_FIXTURE = !process.env.VP_VIDEO;"""
if OLD in s:
    s = s.replace(OLD, NEW.replace('__B64__', "'AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAN2bW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAA+gAAQAA' +\n  'AQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +\n  'AAAAAgAAAqB0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAA+gAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAA' +\n  'AAAAAAABAAAAAAAAAAAAAAAAAABAAAAAACAAAAAgAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAAPoAAAQAAABAAAAAAIY' +\n  'bWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAAAoAAAAKABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRl' +\n  'b0hhbmRsZXIAAAABw21pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAA' +\n  'AQAAAYNzdGJsAAAAv3N0c2QAAAAAAAAAAQAAAK9hdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAACAAIABIAAAASAAAAAAA' +\n  'AAABFUxhdmM2Mi4yOC4xMDMgbGlieDI2NAAAAAAAAAAAAAAAGP//AAAANWF2Y0MBZAAK/+EAGGdkAAqs2UlsBEAAAAMAQAAA' +\n  'AwKDxIllgAEABmjr48siwP34+AAAAAAQcGFzcAAAAAEAAAABAAAAFGJ0cnQAAAAAAAAXaAAAAAAAAAAYc3R0cwAAAAAAAAAB' +\n  'AAAABQAACAAAAAAUc3RzcwAAAAAAAAABAAAAAQAAADhjdHRzAAAAAAAAAAUAAAABAAAQAAAAAAEAACgAAAAAAQAAEAAAAAAB' +\n  'AAAAAAAAAAEAAAgAAAAAHHN0c2MAAAAAAAAAAQAAAAEAAAAFAAAAAQAAAChzdHN6AAAAAAAAAAAAAAAFAAACvAAAAA0AAAAM' +\n  'AAAADAAAAAwAAAAUc3RjbwAAAAAAAAABAAADpgAAAGJ1ZHRhAAAAWm1ldGEAAAAAAAAAIWhkbHIAAAAAAAAAAG1kaXJhcHBs' +\n  'AAAAAAAAAAAAAAAALWlsc3QAAAAlqXRvbwAAAB1kYXRhAAAAAQAAAABMYXZmNjIuMTIuMTAzAAAACGZyZWUAAAL1bWRhdAAA' +\n  'Ap8GBf//m9xF6b3m2Ui3lizYINkj7u94MjY0IC0gY29yZSAxNjUgLSBILjI2NC9NUEVHLTQgQVZDIGNvZGVjIC0gQ29weWxl' +\n  'ZnQgMjAwMy0yMDI1IC0gaHR0cDovL3d3dy52aWRlb2xhbi5vcmcveDI2NC5odG1sIC0gb3B0aW9uczogY2FiYWM9MSByZWY9' +\n  'MyBkZWJsb2NrPTE6MDowIGFuYWx5c2U9MHgzOjB4MTEzIG1lPWhleCBzdWJtZT03IHBzeT0xIHBzeV9yZD0xLjAwOjAuMDAg' +\n  'bWl4ZWRfcmVmPTEgbWVfcmFuZ2U9MTYgY2hyb21hX21lPTEgdHJlbGxpcz0xIDh4OGRjdD0xIGNxbT0wIGRlYWR6b25lPTIx' +\n  'LDExIGZhc3RfcHNraXA9MSBjaHJvbWFfcXBfb2Zmc2V0PS0yIHRocmVhZHM9MSBsb29rYWhlYWRfdGhyZWFkcz0xIHNsaWNl' +\n  'ZF90aHJlYWRzPTAgbnI9MCBkZWNpbWF0ZT0xIGludGVybGFjZWQ9MCBibHVyYXlfY29tcGF0PTAgY29uc3RyYWluZWRfaW50' +\n  'cmE9MCBiZnJhbWVzPTMgYl9weXJhbWlkPTIgYl9hZGFwdD0xIGJfYmlhcz0wIGRpcmVjdD0xIHdlaWdodGI9MSBvcGVuX2dv' +\n  'cD0wIHdlaWdodHA9MiBrZXlpbnQ9MjUwIGtleWludF9taW49NSBzY2VuZWN1dD00MCBpbnRyYV9yZWZyZXNoPTAgcmNfbG9v' +\n  'a2FoZWFkPTQwIHJjPWNyZiBtYnRyZWU9MSBjcmY9MjMuMCBxY29tcD0wLjYwIHFwbWluPTAgcXBtYXg9NjkgcXBzdGVwPTQg' +\n  'aXBfcmF0aW89MS40MCBhcT0xOjEuMDAAgAAAABVliIQAEv/+963fgU3DKzVrt923T8EAAAAJQZokbEP//quAAAAACEGeQniC' +\n  'HzUhAAAACAGeYXRD/0RAAAAACAGeY2pD/0RB'"))
    if "const os = require('node:os');" not in s:
        s = s.replace("const http = require('node:http');", "const http = require('node:http');\nconst os = require('node:os');")
    s = s.replace("  await ctx.close(); await browser.close(); srv.close();",
                  "  await ctx.close(); await browser.close(); srv.close();\n  if (OWN_FIXTURE) { try { fs.unlinkSync(FIXTURE); } catch (e) {} }")
    GUARD.write_text(s, encoding='utf8')
    print('prep: 8751 writes and removes its own fixture')

NOTE = root / 'docs/guard-health.md'
d = NOTE.read_text(encoding='utf8')
HEAD = '## A guard that needed a file nobody writes'
SEC = """
## A guard that needed a file nobody writes

`round8751-the-dock-stays-while-the-player-is-away` read its device file from `process.env.VP_VIDEO || '/tmp/fix8737.mp4'`.
That path was left behind by an earlier round on one box, and nothing on main writes it, so on a clean tip the guard died
before it measured anything:

```
round 8751: harness error ENOENT: no such file or directory, stat '/tmp/fix8737.mp4'
```

A fixture a guard needs and does not create is a guard that runs only where somebody happened to leave the file. It carries
its own now: a one-second 32x32 video, base64 in the file, written to `os.tmpdir()` at the start and unlinked at the end,
with `VP_VIDEO` still overriding it for a run that wants another file. Measured after the repair: green on a clean tip, and
red when the dock is broken (`lpMini447` renamed in `app-1`, four occurrences) - so the fixture made the guard run, it did
not make it pass.

Two things worth keeping. A missing fixture now says so in its own words instead of a bare ENOENT: run with
`TMPDIR=/nonexistent-dir-xyz` and the guard prints "the guard could not write its own video fixture at ... The dock cannot
be measured without a device file, so this is a missing fixture and not a red about the app." A red that reads as an app
defect when it is a missing file costs the next person an investigation; the sentence is the cheapest part of the fix.
"""
if HEAD not in d:
    NOTE.write_text(d.rstrip('\n') + '\n' + SEC, encoding='utf8')
    print('prep: the register carries the fixture rule')
dirty = [f for f in git('diff', '--name-only', 'HEAD').splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-health.md',
                           'tests/round8751-the-dock-stays-while-the-player-is-away.browser.cjs',
                           'scripts/prep-16222.py']))
print('base ' + git('rev-parse', 'HEAD'))
print('files ' + ' '.join(plan))
