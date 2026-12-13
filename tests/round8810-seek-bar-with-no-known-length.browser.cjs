// Round 8810: the seek bar is the main control, and on a file whose length the element does not know it was a
// silent no-op - pressing it computed frac * Infinity and issued a seek to Infinity, which the element ignores.
// Measured before this: a click at the middle logged currentTime assignments of "Infinity", "Infinity" and the
// playhead stayed at 0. It now works the length out and seeks to the fraction that was pressed.
// The test carries its own positive control: the same click, at the same coordinates, on a file whose length IS
// known must land at half - if that does not, the press never reached the bar and nothing else here means anything.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8809-seek-bar-with-no-known-length.browser.cjs
const assert=require('node:assert/strict'),cp=require('child_process'),fs=require('fs'),os=require('os'),path=require('path');
const run=require('./round445-harness.cjs');
let b64=null;
try{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp8809-')),out=path.join(dir,'nodur.webm');
  cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x240:rate=12','-t','6',
    '-c:v','libvpx','-b:v','200k','-f','webm','-live','1','-y',out],{stdio:'ignore'});
  b64=fs.readFileSync(out).toString('base64');
  fs.rmSync(dir,{recursive:true,force:true});
}catch(e){
  console.log('SKIP round 8810: ffmpeg is not available here, so a webm with no duration in its header cannot be built ('+e.message+')');
  process.exit(0);
}
run(async({p,boot,pick,files,errors})=>{
  await boot();
  // every currentTime assignment on the player, so a seek to Infinity is visible rather than silent
  await p.evaluate(()=>{
    window.__seeks=[];
    const d=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'currentTime');
    Object.defineProperty(HTMLMediaElement.prototype,'currentTime',{
      configurable:true,
      get(){return d.get.call(this);},
      set(v){ if(this.id==='lpVideo') window.__seeks.push(String(v)); d.set.call(this,v); }
    });
  });
  // press the middle of the bar, after making sure the press really lands on it
  const pressMiddle=async(depth=0)=>{
    const box=await p.evaluate(()=>{
      const bar=document.querySelector('#lpSeekBar');
      bar.scrollIntoView({block:'center'});
      return new Promise(res=>{
        let last=null,same=0;
        const t=setInterval(()=>{
          const y=window.scrollY;
          if(y===last)same++;else{same=0;last=y;}
          if(same>=4){clearInterval(t);
            const r=bar.getBoundingClientRect(),x=r.x+r.width/2,y2=r.y+r.height/2;
            const hit=document.elementFromPoint(x,y2);
            res({x,y:y2,hit:hit?(hit.id||hit.tagName):null});}
        },40);
      });
    });
    if(box.hit!=='lpSeekBar'){ await p.waitForTimeout(400); return pressMiddle(); }
    assert.equal(box.hit,'lpSeekBar','the press lands on the seek bar itself (elementFromPoint)');
    await p.evaluate(()=>{window.__seeks=[];});
    await p.mouse.click(box.x,box.y);
    await p.waitForTimeout(700);
    return p.evaluate(()=>{const v=document.querySelector('#lpVideo'),bar=document.querySelector('#lpSeekBar');
      return {t:+v.currentTime.toFixed(3),dur:String(v.duration),now:bar.getAttribute('aria-valuenow'),seeks:window.__seeks.slice(),mark:v.dataset.barResolve8809||null};});
  };
  const st=()=>p.evaluate(()=>{const v=document.querySelector('#lpVideo'),bar=document.querySelector('#lpSeekBar');
    return {t:+v.currentTime.toFixed(3),dur:String(v.duration),known:v.dataset.lenKnown8812||null,now:bar.getAttribute('aria-valuenow'),seeks:window.__seeks.slice()};});

  // 1. POSITIVE CONTROL: the same press on a file whose length is known must land at half.
  await pick([files[0]]); await p.waitForTimeout(800);
  let s=await pressMiddle();
  assert.ok(Math.abs(s.t-17.5)<0.9,'the instrument works: the same press on a 35s file lands at half ('+s.t+')');
  assert.equal(s.now,'50','and the bar reads half: valuenow='+s.now);

  // 2. The headerless file, held in the unknown state the way the app records it (the probe mark).
  await p.evaluate(()=>{document.querySelector('#lpVideo').addEventListener('loadstart',function(){this.dataset.lenProbe8806='done';});});
  await p.evaluate(async({b64})=>{
    const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    const f=new File([bin],'nodur.webm',{type:'video/webm',lastModified:1700000000000});
    const dt=new DataTransfer(); dt.items.add(f);
    const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
  },{b64});
  await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2,null,{timeout:8000});
  await p.waitForTimeout(700);
  s=await st();
  assert.equal(s.dur,'Infinity','the file is in the unknown-length state: '+s.dur);
  assert.equal(s.now,null,'and the bar asserts no fraction: valuenow='+s.now);

  s=await pressMiddle();
  // Round 8848: the press resolves the length offscreen, so the answer arrives a moment after the press.
  await p.waitForFunction(()=>{const el=document.querySelector('#lpVideo');return (Number.isFinite(el.duration)&&el.duration>0)||Number(el.dataset.lenKnown8812)>0;},null,{timeout:8000});
  s=await st();
  // Round 8848: this pin asserted a mechanism, not a behaviour. The press resolves the length on the offscreen
  // element, so the visible element's own duration can stay Infinity while the app knows the length - the bar,
  // the chips and the loop card all ask that one answer. What a person gets is that the length is known and the
  // playhead lands at the pressed fraction, and that is what this now asks.
  const len8810=(isFinite(+s.dur)&&+s.dur>0)?+s.dur:Number(s.known);
  assert.ok(len8810>5&&len8810<7,'pressing the bar resolved the length ('+s.dur+' on the element, '+s.known+' known to the app)');
  assert.ok(Math.abs(s.t-len8810/2)<0.09,'and the playhead landed where the press was made, at half ('+s.t+' of '+len8810+')');
  assert.ok(Math.abs(+s.now-50)<=2,'the bar reports that position afterwards: valuenow='+s.now);
  assert.deepEqual(s.seeks.filter(v=>/Infinity|NaN/.test(v)),[],'and no seek to a non-number was issued: '+JSON.stringify(s.seeks));

  assert.deepEqual(errors,[]);
  console.log('PASS the seek bar honours a press on a file with no known length: the length is resolved, the playhead lands at the pressed fraction, and no seek to Infinity is issued');
});
