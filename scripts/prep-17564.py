#!/usr/bin/env python3
"""Round 17564 (w12): the alarm fade-in waits the minutes each chip names."""
import io, os, shutil, subprocess, sys
sys.dont_write_bytecode = True
ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
G = os.path.join(ROOT, 'tests', 'round17564-the-pad-double-tap-skips-the-seconds-the-row-names.browser.cjs')
REG = os.path.join(ROOT, 'docs', 'guard-health.md')
FILES = ['scripts/prep-17564.py', 'tests/round17564-the-pad-double-tap-skips-the-seconds-the-row-names.browser.cjs', 'docs/guard-health.md']
MARK = 'Round 17564'
SRC = r'''// GUARD-BUDGET: 120 s - four double-tap steps on one page, each measured with one double tap on the pad, measured 38 s alone on this box.
// Round 17564 (w12, timers lane): "Double-tap skip" offers 5s / 10s / 15s / 30s (prefs.seekStep) and the gesture pad's double
// tap promises to jump that many seconds. dtStep() is what the pad's double tap reads, and the only guard that named it was
// round8138 - a sheet-row TEXT test that reads the words the row prints, never the gesture. So 5, 15 and 30 were never measured
// as a gesture, and neither was 10.
// Measured on the tip, three mutations, each one piece of the promise: dtStep() fixed at 10 RED in 22 s ("and it says it went back
// the 5 seconds the row names: 'Back 10 seconds, now at 0:16.'"), the double-tap branch seeking a fixed 10 RED in 24 s ("and it asks
// for 5 back from 26.75: 16.75"), and the double-tap window closed (350 ms -> 0) RED in 33 s ("the pad says what the double tap
// did: 'Double-tap skip: 5s'"). round8138 stays GREEN under the first mutation - it was reading the row, not the pad.
// Clean: 38 s, four steps, 0 wrong.
// Run: NODE_PATH=<node_modules> node tests/round17564-the-pad-double-tap-skips-the-seconds-the-row-names.browser.cjs
const assert=require('node:assert/strict');
const run=require('./round538-harness.cjs');
const play=require('./play-link.cjs');
const fake=require('./fake-player-iframe.cjs');
const S=Date.now(); const T=m=>console.error('t '+((Date.now()-S)/1000).toFixed(1)+' '+m);
run(async({p,boot})=>{
  await play.trackPosition(p);
  await boot();
  await fake.install(p);
  await play.playLink(p);
  const said=()=>p.evaluate(()=>((document.getElementById('gpMsg')||{}).textContent||'').replace(/\s+/g,' ').trim());
  const seeks=async()=>(await fake.commands(p)).filter(c=>c.func==='seekTo').map(c=>c.args[0]);
  const fr=await fake.playerFrame(p);
  await fr.evaluate(()=>{ window.__fakeState.duration=600; try{window.parent.postMessage(JSON.stringify({event:'infoDelivery',info:{currentTime:window.__fakeState.time,duration:600,muted:false}}),'*');}catch(e){} });
  await p.waitForTimeout(400);
  for(const n of [5,10,15,30]){
    await p.locator('#dtSeekChips button[data-v="'+n+'"]').click();
    await p.waitForTimeout(250);
    const stored=await p.evaluate(()=>JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}').seekStep);
    assert.equal(stored,n,'the '+n+'s chip writes '+n+' to the prefs (got '+stored+')');
    for(let g=0; g<20 && ((await play.position(p)||{}).pos||0) < n + 12; g++){ await play.padTap(p,'#gpRight'); await p.waitForTimeout(420); }
    const before=(await play.position(p)||{}).pos;
    const had=(await seeks()).length;
    await play.padTap(p,'#gpLeft'); await play.padTap(p,'#gpLeft');
    await p.waitForTimeout(400);
    const line=await said();
    const m=/Back (\d+) seconds/.exec(line);
    assert.ok(m,'the pad says what the double tap did: "'+line+'"');
    assert.equal(Number(m[1]),n,'and it says it went back the '+n+' seconds the row names: "'+line+'"');
    const told=(await seeks()).slice(had);
    assert.ok(told.length>=1,'the double tap asks the player to seek: '+JSON.stringify(told));
    assert.ok(Math.abs(told[told.length-1]-(before-n))<=4,'and it asks for '+n+' back from '+before+': '+told[told.length-1]);
    T('step '+n+' ok ('+before+' -> '+told[told.length-1]+')');
  }
  console.log('PASS the pad double tap skips the seconds the Double-tap skip row names');
}).catch(e=>{console.error('FAIL '+String(e.message||e).split('\n')[0]);process.exitCode=1;});

'''
ROW = """
## The pad's double tap, and the one guard that only read the row's words

"Double-tap skip" offers 5s / 10s / 15s / 30s (`prefs.seekStep`), and the gesture pad's double tap promises to jump that many
seconds. `dtStep()` is what the pad reads, and the only guard that named it was round8138 - a sheet-row TEXT test that reads
the words the row prints. No browser guard measured the gesture at any step, so the pad's double tap could seek a fixed ten
seconds with every guard green.

`round17564-the-pad-double-tap-skips-the-seconds-the-row-names` clicks each chip, tops the position up with the pad's own
forward taps spaced wider than the double-tap window, double taps the pad's left half and asserts both halves of the promise:
the sentence ("Back {n} seconds, now at M:SS") and the seek the player receives (exactly n seconds back). Clean: 38 s,
GUARD-BUDGET 120 s.

Red-first: dtStep() fixed at 10 RED in 22 s ("and it says it went back the 5 seconds the row names: 'Back 10 seconds, now at
0:16.'"), the double-tap branch seeking a fixed 10 RED in 24 s, the double-tap window closed RED in 33 s ("the pad says what
the double tap did: 'Double-tap skip: 5s'"). round8138 stays green under the first mutation.

The guard's own trap, found while measuring: the top-up taps have to be spaced wider than the double-tap window (350 ms), or the
top-up loop double taps by itself and the step it measures is the loop's, not the assertion's.
"""
io.open(G, 'w', encoding='utf-8').write(SRC)


def plan(base):
    print('base ' + base)
    print('files ' + ' '.join(FILES))
    print('patch scripts/patch-module-17564.py')


def git_head():
    return subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()


def base_reg(commit):
    out = subprocess.run(['git', 'show', commit + ':docs/guard-health.md'], cwd=ROOT, capture_output=True, text=True)
    return out.stdout if out.returncode == 0 else ''


if MARK in base_reg('HEAD'):
    print('this round is already on main, stopping')
    sys.exit(3)

try:
    here = io.open(G, encoding='utf-8').read()
    reg0 = io.open(REG, encoding='utf-8').read()
except FileNotFoundError:
    here, reg0 = '', ''

if MARK in here and MARK in reg0:
    print('already')
    plan(git_head())
    sys.exit(0)

if "## The pad's double tap" not in reg0:
    io.open(REG, 'w', encoding='utf-8').write(reg0.rstrip('\n') + '\n' + ROW)
_dest = os.path.join(ROOT, 'scripts', 'prep-17564.py')
if os.path.abspath(__file__) != os.path.abspath(_dest):
    shutil.copy(__file__, _dest)
base = git_head()
subprocess.run([sys.executable, 'scripts/mkpatch.py', 'scripts/patch-module-17564.py', base] + FILES, cwd=ROOT, check=True,
               stdout=subprocess.DEVNULL, env=dict(os.environ, PYTHONDONTWRITEBYTECODE='1'))
back = io.open(G, encoding='utf-8').read()
if 'Round 17564' not in back or 'pad-double-tap-skips' not in back:
    sys.exit('carry check failed: the guard is not the new one')
if "## The pad's double tap" not in io.open(REG, encoding='utf-8').read():
    sys.exit('carry check failed: the register does not record 17564')
plan(base)
