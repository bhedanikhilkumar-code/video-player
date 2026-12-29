#!/usr/bin/env python3
"""Round 14909 (w29, tooling): round13951's fake ffmpeg answers the three questions the app asks it.

The guard stubs this server's own ffmpeg with a function that writes a file of a chosen size and returns a result with no
stderr. Round 14207 reads the shape of the file from that same probe, and round 14552 counts the frames a cut really kept,
so the fake was answering neither: do_download died on the missing attribute and then on a missing frame count, and the
guard's cap and trim claims never ran. The fake now answers the probe, the frame count and the cut.
"""
import io, sys

PATH = 'tests/round13951-a-trim-is-measured-after-the-cut_test.py'

OLD = """        def fake_ffmpeg(cmd, **kw):
            with open(cmd[-1], 'wb') as fh:
                fh.write(b'y' * (source_size if cut_size is None else cut_size))
            return types.SimpleNamespace(returncode=0)"""

NEW = """        def fake_ffmpeg(cmd, **kw):
            # Round 14909 (w29): the app probes with this same binary, so one fake has to answer three different questions -
            # what the file carries, how many frames the cut really kept, and the cut itself. It used to answer none of them
            # (no stderr at all), which is why this guard died on a missing attribute and then on a missing frame count.
            if 'null' in cmd:
                return types.SimpleNamespace(returncode=0, stdout='',
                                             stderr='frame=   12 fps=0.0 q=-1.0 size=N/A time=00:00:01.00 bitrate=N/A speed=1x\\n')
            if '-i' in cmd and not any(a.startswith('-c') for a in cmd):
                return types.SimpleNamespace(returncode=0, stdout='', stderr=(
                    'Input #0, mov,mp4,m4a,3gp,3g2,mj2, from \\'source.mp4\\':\\n'
                    '  Duration: 00:00:30.00, start: 0.000000, bitrate: 128 kb/s\\n'
                    '  Stream #0:0[0x1](und): Video: h264 (High), yuv420p(progressive), 32x32, 25 fps\\n'
                    '  Stream #0:1[0x2](und): Audio: aac (LC), 44100 Hz, mono, fltp\\n'))
            with open(cmd[-1], 'wb') as fh:
                fh.write(b'y' * (source_size if cut_size is None else cut_size))
            return types.SimpleNamespace(returncode=0, stdout='', stderr='')"""

s = io.open(PATH, encoding='utf-8').read()
if 'three different questions' in s:
    print('round 14909: already applied')
    sys.exit(0)
if s.count(OLD) != 1:
    raise SystemExit('round 14909: the fake ffmpeg is not in %s (%d matches)' % (PATH, s.count(OLD)))
io.open(PATH, 'w', encoding='utf-8', newline='\n').write(s.replace(OLD, NEW))
print('round 14909: the fake ffmpeg answers the probe, the frame count and the cut')
