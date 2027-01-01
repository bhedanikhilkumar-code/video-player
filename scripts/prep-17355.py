#!/usr/bin/env python3
"""Round 17355 (w12): one guard for the three idle-lock choices."""
import io, os, shutil, subprocess, sys
sys.dont_write_bytecode = True
ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
G = os.path.join(ROOT, 'tests', 'round17355-every-idle-lock-choice-locks-at-the-minutes-it-names.browser.cjs')
REG = os.path.join(ROOT, 'docs', 'guard-health.md')
FILES = ['scripts/prep-17355.py', 'tests/round17355-every-idle-lock-choice-locks-at-the-minutes-it-names.browser.cjs', 'docs/guard-health.md']
MARK = 'Round 17355'
SRC = r'''// Round 17355 (w12, timers lane): the touch lock's three idle choices - 5, 15 and 30 minutes - and the promise under them:
// "the lock comes on after that much no touch, typing, scrolling or playback ... Checked about every 15 seconds while this
// page is visible." Four guards mention lockIdle345 at all and every one of them sets it to 0 or -1, so the three timed
// choices were never measured at their fire points. Measured with the idle check clamped to Math.min(minutes, 5): this guard
// RED in 28 s, "with the lock set to 15 idle minutes, 14:30 of no activity does not lock". Clean: 38 s.
// Two shapes it had to get right: the idle check is a 15 s interval created at page load, so the clock is installed BEFORE
// the reload (a clock installed after the page is up never fires it); and a fresh open asks for the PIN whatever the away
// rule says, so each case unlocks first and no video plays - the row counts playback as activity.
// Run: NODE_PATH=<node_modules> node tests/round17355-every-idle-lock-choice-locks-at-the-minutes-it-names.browser.cjs
const assert=require('node:assert/strict');
const run=require('./round445-harness.cjs');
const SALT='abcd1234', PIN='1234';
function fnv(salt,pin){let str=salt+':'+pin,h=0x811c9dc5;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=(h*0x01000193)>>>0;}return ('0000000'+h.toString(16)).slice(-8);}
const LOCK=JSON.stringify({s:SALT,h:fnv(SALT,PIN)});
run(async({p,boot})=>{
  const S=Date.now(); const T=m=>console.error('t '+((Date.now()-S)/1000).toFixed(1)+' '+m);
  const locked=()=>p.evaluate(()=>{const l=document.getElementById('vpLock288');return !!(l&&l.open);});
  await boot();
  // the idle check is a 15 s interval created at page load, so the clock has to be in before the page is
  await p.clock.install({time:new Date('2026-12-19T12:00:00')});
  const seen=[];
  for(const n of [5,15,30]){
    await p.evaluate(({lock,n})=>{
      localStorage.setItem('vp-lock288.v1',lock);
      const pr=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');
      pr.lockIdle345=n; pr.lockAway345=-1;
      localStorage.setItem('vp-prefs.v1',JSON.stringify(pr));
    },{lock:LOCK,n});
    await p.reload({waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
    await p.evaluate(({PIN})=>{
      const l=document.getElementById('vpLock288'), inp=document.getElementById('vpLockIn288'), go=document.getElementById('vpLockGo288');
      if(l&&l.open&&inp&&go){ inp.value=PIN; inp.dispatchEvent(new Event('input',{bubbles:true})); go.click(); }
    },{PIN});
    await p.waitForTimeout(400);
    assert.equal(await locked(),false,'the PIN opens the lock before the idle clock starts');
    await p.clock.fastForward((n*60-30)*1000);
    assert.equal(await locked(),false,'with the lock set to '+n+' idle minutes, '+(n-1)+':30 of no activity does not lock');
    await p.clock.fastForward(60*1000);
    assert.equal(await locked(),true,'and the '+n+'-minute choice locks once that many idle minutes have gone');
    seen.push(n); T('case '+n+' ok');
  }
  assert.deepEqual(seen,[5,15,30],'all three idle choices were driven');
  console.log('PASS the idle lock fires at the minutes each choice names');
}).catch(e=>{console.error('FAIL '+String(e.message||e).split('\n')[0]);process.exitCode=1;});

'''
ROW = """
## Three idle-lock choices, and the guards that only ever set Off

The touch lock's row offers Off / After 5 idle minutes / After 15 / After 30 and promises the lock comes on after that much
no touch, typing, scrolling or playback, checked about every 15 seconds while the page is visible. Four guards mention
`lockIdle345` at all and the values they set are 0 and -1 - off, both of them. The 5, 15 and 30 minute choices were never
measured at their fire points.

Measured with the idle check clamped to `Math.min(minutes, 5)`: `round17355-every-idle-lock-choice-locks-at-the-minutes-it-names`
RED in 28 s, "with the lock set to 15 idle minutes, 14:30 of no activity does not lock", because the 15-minute choice locked
at 5. Clean: 38 s, three choices, 0 wrong.

Two shapes the guard had to get right, both measured here rather than guessed:

- the idle check is a 15 second interval created at page load, so `p.clock.install()` has to happen BEFORE the reload. A clock
  installed after the page is up never fires that interval, and the guard sits green against a lock that never comes. This is
  the opposite of the Focus card, whose interval is created by the Start press and can be reached by a clock installed later.
- a fresh open asks for the PIN whatever the away rule says, so each case unlocks first, and no video plays: the row counts
  playback as activity, and a playing file keeps the idle clock at zero forever.

Still unmeasured: the away choices (30 s, 1 min, 5 min away). This guard covers the idle half only.
"""
io.open(G, 'w', encoding='utf-8').write(SRC)


def plan(base):
    print('base ' + base)
    print('files ' + ' '.join(FILES))
    print('patch scripts/patch-module-17355.py')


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

if '## Three idle-lock choices' not in reg0:
    io.open(REG, 'w', encoding='utf-8').write(reg0.rstrip('\n') + '\n' + ROW)
_dest = os.path.join(ROOT, 'scripts', 'prep-17355.py')
if os.path.abspath(__file__) != os.path.abspath(_dest):
    shutil.copy(__file__, _dest)
base = git_head()
subprocess.run([sys.executable, 'scripts/mkpatch.py', 'scripts/patch-module-17355.py', base] + FILES, cwd=ROOT, check=True,
               stdout=subprocess.DEVNULL, env=dict(os.environ, PYTHONDONTWRITEBYTECODE='1'))
back = io.open(G, encoding='utf-8').read()
if 'Round 17355' not in back or 'every-idle-lock-choice' not in back:
    sys.exit('carry check failed: the guard is not the new one')
if '## Three idle-lock choices' not in io.open(REG, encoding='utf-8').read():
    sys.exit('carry check failed: the register does not record 17355')
plan(base)
