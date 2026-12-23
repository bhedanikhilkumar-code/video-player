// Hunt: every element whose own text is wider than the box that clips it, with the cut made invisible
// (overflow hidden, text-overflow clip, no animation, no scroll). Same family as the mini title.
const {chromium}=require('/tmp/vp/node_modules/playwright');
const fs=require('fs'),http=require('http'),path=require('path');
const ROOT='/tmp/vp';
function serve(){return new Promise((res,rej)=>{const s=http.createServer((q,r)=>{try{const rel=new URL(q.url,'http://l').pathname.replace(/^\//,'')||'index.html';const f=path.join(ROOT,rel);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;r.end('nope');return;}const ext=path.extname(f);r.setHeader('content-type',ext==='.html'?'text/html; charset=utf-8':ext==='.js'?'text/javascript':'application/octet-stream');r.end(fs.readFileSync(f));}catch(e){r.statusCode=500;r.end('e');}});s.on('error',rej);s.listen(0,'127.0.0.1',()=>res(s));});}

// Round 13583 (w17): the cue panel says what it actually needs when it cannot be used.
//
// Measured at 766af089 with no video: #pcStatus509 reads "No cues yet. Add a time and an action." while #pcAdd509 is
// disabled, and filling the name and the time does not enable it - the panel asks for a time and an action the person has
// already given, and never says the real reason. The reason is the panel's own: it works on device files only, and the app
// already has that sentence, translated, for another control ("Load one of your own video or audio files first - this one
// works on device files.").
const SAYS='Load one of your own video or audio files first - this one works on device files.';
(async()=>{
  const srv=await serve(); const origin='http://127.0.0.1:'+srv.address().port;
  const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
  const problems=[];
  for (const W of [390,320]) {
    const ctx=await b.newContext({viewport:{width:W,height:720},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    await ctx.addInitScript(()=>{ try{ localStorage.setItem('vp-tour.v1','1'); }catch(e){} });
    const p=await ctx.newPage();
    await p.goto(origin+'/',{waitUntil:'commit'});
    await p.waitForFunction(()=>window.__vpMainOk325===true,null,{timeout:60000});
    await p.waitForTimeout(1200);
    const noFile=await p.evaluate(()=>{
      document.querySelectorAll('details').forEach(d=>{ d.open=true; });
      const st=document.getElementById('pcStatus509'), add=document.getElementById('pcAdd509'), n=document.getElementById('pcName509'), t=document.getElementById('pcTime509');
      if(n&&t){ n.value='A cue name'; n.dispatchEvent(new Event('input',{bubbles:true})); t.value='3'; t.dispatchEvent(new Event('input',{bubbles:true})); }
      return {status:(st?st.textContent:'').trim(), disabled:add?!!add.disabled:null};
    });
    if(noFile.status !== SAYS) problems.push(W+' px, no file: the panel says '+JSON.stringify(noFile.status)+' where it should say why it cannot be used');
    const withFile=await p.evaluate(async ()=>{
      const v=document.getElementById('lpVideo');
      const rate=8000, secs=1, n=rate*secs, bytes=new Uint8Array(44+n*2), dv=new DataView(bytes.buffer);
      function ws(o,s){ for(let i=0;i<s.length;i++) bytes[o+i]=s.charCodeAt(i); }
      ws(0,'RIFF'); dv.setUint32(4,36+n*2,true); ws(8,'WAVEfmt '); dv.setUint32(16,16,true); dv.setUint16(20,1,true); dv.setUint16(22,1,true);
      dv.setUint32(24,rate,true); dv.setUint32(28,rate*2,true); dv.setUint16(32,2,true); dv.setUint16(34,16,true); ws(36,'data'); dv.setUint32(40,n*2,true);
      v.hidden=false; v.src=URL.createObjectURL(new Blob([bytes],{type:'audio/wav'}));
      await new Promise(r=>{ if(v.duration>0) return r(); v.addEventListener('loadedmetadata',()=>r(),{once:true}); setTimeout(r,4000); });
      await new Promise(r=>setTimeout(r,400));
      const st=document.getElementById('pcStatus509'), add=document.getElementById('pcAdd509');
      return {status:(st?st.textContent:'').trim(), disabled:add?!!add.disabled:null, dur:v.duration};
    });
    if(withFile.status.indexOf(SAYS) >= 0) problems.push(W+' px, a device file open: the panel still asks for a file ('+JSON.stringify(withFile.status)+')');
    if(withFile.disabled) problems.push(W+' px, a device file open: the add control is still disabled with a '+Math.round(withFile.dur*10)/10+' s file open');
    console.log(W+' px: no file -> '+JSON.stringify(noFile.status)+' (add disabled '+noFile.disabled+'); with a '+Math.round(withFile.dur*10)/10+' s device file -> '+JSON.stringify(withFile.status)+' (add disabled '+withFile.disabled+')');
    await ctx.close();
  }
  await b.close(); srv.close();
  if(problems.length){ console.error('Round 13583: FAIL - the cue panel does not say what it needs:\n  '+problems.join('\n  ')); process.exit(1); }
  console.log('Round 13583: the cue panel asks for a device file when it has none, and stops asking once one is open, at 390 and 320 px');
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
