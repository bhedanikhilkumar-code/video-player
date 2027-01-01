#!/usr/bin/env python3
"""Round 17361 (w12): one guard for the five away-lock choices."""
import io, os, shutil, subprocess, sys
sys.dont_write_bytecode = True
ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
G = os.path.join(ROOT, 'tests', 'round17361-every-away-lock-choice-locks-after-the-seconds-it-names.browser.cjs')
REG = os.path.join(ROOT, 'docs', 'guard-health.md')
FILES = ['scripts/prep-17361.py', 'tests/round17361-every-away-lock-choice-locks-after-the-seconds-it-names.browser.cjs', 'docs/guard-health.md']
MARK = 'Round 17361'
SRC = r'''// GUARD-BUDGET: 110 s - five away choices on one page, each with its own reload (Off, on every return, 30 s, 1 min, 5 min),
// measured 53 s alone on this box; the waits are clock jumps, so the cost is the five boots.
// Round 17361 (w12, timers lane): "Lock after switching apps" offers Off / On every return / After 30 s / After 1 min /
// After 5 min away (-1, 0, 30, 60, 300) and promises the PIN is asked again on return. The four guards that mention
// lockAway345 set it to -1 or 0 only, so the three timed choices were never measured at their thresholds. Measured with
// awayDue345 clamped to Math.min(seconds, 30): this guard RED in 43 s, "with the away rule "60" seconds, returning after
// 59 s does not lock yet". Clean: 53 s, five choices, 0 wrong.
// Shape: the away check runs on the visibilitychange event itself, so the stub has to replace document.hidden AND
// document.visibilityState (the app reads both), and the clock has to be in before the hide/return pair.
// Run: NODE_PATH=<node_modules> node tests/round17361-every-away-lock-choice-locks-after-the-seconds-it-names.browser.cjs
const assert=require('node:assert/strict');
const run=require('./round445-harness.cjs');
const SALT='abcd1234', PIN='1234';
function fnv(salt,pin){let str=salt+':'+pin,h=0x811c9dc5;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=(h*0x01000193)>>>0;}return ('0000000'+h.toString(16)).slice(-8);}
const LOCK=JSON.stringify({s:SALT,h:fnv(SALT,PIN)});
run(async({p,boot})=>{
  const S=Date.now(); const T=m=>console.error('t '+((Date.now()-S)/1000).toFixed(1)+' '+m);
  const locked=()=>p.evaluate(()=>{const l=document.getElementById('vpLock288');return !!(l&&l.open);});
  // the page's own visibility, stubbed: setHidden flips document.hidden and fires the event the app listens for
  const setHidden=(hide)=>p.evaluate((hide)=>{
    if(!window.__vpVisStub){
      let flag=false;
      Object.defineProperty(document,'hidden',{configurable:true,get:()=>flag});
      Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>flag?'hidden':'visible'});
      window.__vpVisStub={set:(v)=>{flag=v;}};
    }
    window.__vpVisStub.set(hide);
    document.dispatchEvent(new Event('visibilitychange'));
    return document.hidden;
  },hide);
  await boot();
  await p.clock.install({time:new Date('2026-12-19T12:00:00')});
  const cases=[{away:-1,expect:'never',ms:400000},{away:0,expect:'every',ms:1000},{away:30,expect:'at',ms:31000},{away:60,expect:'at',ms:61000},{away:300,expect:'at',ms:301000}];
  const seen=[];
  for(const c of cases){
    await p.evaluate(({lock,away})=>{
      localStorage.setItem('vp-lock288.v1',lock);
      const pr=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');
      pr.lockIdle345=0; pr.lockAway345=away;
      localStorage.setItem('vp-prefs.v1',JSON.stringify(pr));
    },{lock:LOCK,away:c.away});
    await p.reload({waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
    await p.evaluate(({PIN})=>{
      const l=document.getElementById('vpLock288'), inp=document.getElementById('vpLockIn288'), go=document.getElementById('vpLockGo288');
      if(l&&l.open&&inp&&go){ inp.value=PIN; inp.dispatchEvent(new Event('input',{bubbles:true})); go.click(); }
    },{PIN});
    await p.waitForTimeout(300);
    assert.equal(await locked(),false,'the PIN opens the lock before the away clock starts');
    if(c.away>0){
      await setHidden(true);
      await p.clock.fastForward((c.away-1)*1000);
      await setHidden(false);
      await p.waitForTimeout(150);
      assert.equal(await locked(),false,'with the away rule "'+c.away+'" seconds, returning after '+(c.away-1)+' s does not lock yet');
    }
    await setHidden(true);
    await p.clock.fastForward(c.ms);
    await setHidden(false);
    await p.waitForTimeout(200);
    const after=await locked();
    if(c.expect==='never') assert.equal(after,false,'with the away rule Off, returning after '+(c.ms/1000)+' s does not lock: '+after);
    else assert.equal(after,true,'with the away rule "'+c.away+'", returning after '+(c.ms/1000)+' s locks: '+after);
    seen.push(c.away); T('case '+c.away+' ok');
  }
  assert.deepEqual(seen,[-1,0,30,60,300],'all five away choices were driven');
  console.log('PASS the away lock follows each choice it names');
}).catch(e=>{console.error('FAIL '+String(e.message||e).split('\n')[0]);process.exitCode=1;});

'''
ROW = """
## Five away-lock choices, and the guards that only ever set Off

"Lock after switching apps" offers Off / On every return / After 30 seconds away / After 1 minute away / After 5 minutes away
(-1, 0, 30, 60, 300) and promises the PIN is asked again on return. The four guards that mention `lockAway345` set it to -1
or 0 only, so the three timed choices were never measured at their thresholds.

Measured with `awayDue345` clamped to `Math.min(seconds, 30)`:
`round17361-every-away-lock-choice-locks-after-the-seconds-it-names` RED in 43 s - "with the away rule "60" seconds,
returning after 59 s does not lock yet", because the 60-second choice locked at 30. Clean: 53 s, five choices, 0 wrong,
GUARD-BUDGET 110 s.

The shape it needed: the away check runs on the `visibilitychange` event itself, not on an interval, so it does not need the
clock before the reload the way the idle half did (round 17355) - but the stub has to replace `document.hidden` AND
`document.visibilityState`, because the app reads both, and the clock has to be in before the hide/return pair.

With this the touch lock's whole row is measured: idle 5/15/30 in round 17355, away -1/0/30/60/300 here.
"""
io.open(G, 'w', encoding='utf-8').write(SRC)


def plan(base):
    print('base ' + base)
    print('files ' + ' '.join(FILES))
    print('patch scripts/patch-module-17361.py')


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

if '## Five away-lock choices' not in reg0:
    io.open(REG, 'w', encoding='utf-8').write(reg0.rstrip('\n') + '\n' + ROW)
_dest = os.path.join(ROOT, 'scripts', 'prep-17361.py')
if os.path.abspath(__file__) != os.path.abspath(_dest):
    shutil.copy(__file__, _dest)
base = git_head()
subprocess.run([sys.executable, 'scripts/mkpatch.py', 'scripts/patch-module-17361.py', base] + FILES, cwd=ROOT, check=True,
               stdout=subprocess.DEVNULL, env=dict(os.environ, PYTHONDONTWRITEBYTECODE='1'))
back = io.open(G, encoding='utf-8').read()
if 'Round 17361' not in back or 'every-away-lock-choice' not in back:
    sys.exit('carry check failed: the guard is not the new one')
if '## Five away-lock choices' not in io.open(REG, encoding='utf-8').read():
    sys.exit('carry check failed: the register does not record 17361')
plan(base)
