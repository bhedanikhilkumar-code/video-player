// Hunt: every element whose own text is wider than the box that clips it, with the cut made invisible
// (overflow hidden, text-overflow clip, no animation, no scroll). Same family as the mini title.
const {chromium}=require('/tmp/vp/node_modules/playwright');
const fs=require('fs'),http=require('http'),path=require('path');
const ROOT='/tmp/vp';
function serve(){return new Promise((res,rej)=>{const s=http.createServer((q,r)=>{try{const rel=new URL(q.url,'http://l').pathname.replace(/^\//,'')||'index.html';const f=path.join(ROOT,rel);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;r.end('nope');return;}const ext=path.extname(f);r.setHeader('content-type',ext==='.html'?'text/html; charset=utf-8':ext==='.js'?'text/javascript':'application/octet-stream');r.end(fs.readFileSync(f));}catch(e){r.statusCode=500;r.end('e');}});s.on('error',rej);s.listen(0,'127.0.0.1',()=>res(s));});}

const VID='M7lc1UVf-VE';
const LONG='A name I gave this video that is much longer than the chip that shows it, sixty+';



// Round 13612 (w17): the Video to tag select says when it has shortened a name, and keeps both ends.
// Measured at b8849d02: the closed select shows 28 characters of its text at 390 px and 26 at 320, while the option text
// was the name cut to 60 - so a person saw a name cut at a place the control never shows, with no marker at all.
(async()=>{
  const srv=await serve(); const origin='http://127.0.0.1:'+srv.address().port;
  const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
  const problems=[];
  for (const W of [390,320]) {
    const ctx=await b.newContext({viewport:{width:W,height:720},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    await ctx.addInitScript(({vid,name})=>{
      try{
        if(sessionStorage.getItem('w17tg')) return;
        localStorage.clear(); localStorage.setItem('vp-tour.v1','1');
        var prefs={customNames480:{}}; prefs.customNames480[vid]=name;
        localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
        localStorage.setItem('vp-library.v1', JSON.stringify({hist:[{id:vid,title:'Stored title',ts:Date.now()}], favs:[], queue:[], later:[]}));
        sessionStorage.setItem('w17tg','1');
      }catch(e){}
    }, {vid:VID,name:LONG});
    const p=await ctx.newPage();
    await p.goto(origin+'/',{waitUntil:'commit'});
    await p.waitForFunction(()=>window.__vpMainOk325===true,null,{timeout:60000});
    await p.waitForTimeout(1500);
    await p.evaluate(()=>{ document.querySelectorAll('details').forEach(d=>{d.open=true;}); });
    await p.waitForTimeout(400);
    const out=await p.evaluate((name)=>{
      const sel=document.getElementById('tgVid');
      if(!sel) return {err:'no #tgVid'};
      const opt=[...sel.options].find(o=>(o.title||'').includes(name) || (o.textContent||'').includes(name.slice(0,10)));
      if(!opt) return {err:'no option for the name', opts:[...sel.options].map(o=>(o.textContent||'').slice(0,20))};
      const cs=getComputedStyle(sel);
      const canvas=document.createElement('canvas'), cx=canvas.getContext('2d');
      cx.font=(cs.fontStyle||'normal')+' '+(cs.fontWeight||'400')+' '+(cs.fontSize||'16px')+' '+(cs.fontFamily||'sans-serif');
      const room=Math.max(60, sel.clientWidth-(parseFloat(cs.paddingLeft)||0)-(parseFloat(cs.paddingRight)||0)-24);
      return {text:opt.textContent||'', len:(opt.textContent||'').length, optTitle:opt.title||'', selTitle:sel.title||'', selW:sel.clientWidth, room:Math.round(room), fits:cx.measureText(opt.textContent||'').width <= room+1};
    }, LONG);
    if(out.err){ problems.push(W+' px: '+out.err); await ctx.close(); continue; }
    if(out.text.indexOf('\u2026') < 0) problems.push(W+' px: the option is shortened with no marker ('+JSON.stringify(out.text)+')');
    if(out.text.slice(0,6) !== LONG.slice(0,6)) problems.push(W+' px: the option lost the beginning of the name ('+JSON.stringify(out.text)+')');
    if(out.text.slice(-5) !== LONG.slice(-5)) problems.push(W+' px: the option lost the end of the name ('+JSON.stringify(out.text)+')');
    if(out.optTitle !== LONG) problems.push(W+' px: the option carries no title with the whole name (title '+JSON.stringify(out.optTitle)+')');
    if(out.selTitle !== LONG) problems.push(W+' px: the select carries no title with the whole name (title '+JSON.stringify(out.selTitle)+')');
    if(!out.fits) problems.push(W+' px: the shortened name is still wider than the '+Math.round(out.room)+' px the control shows');
    console.log(W+' px: '+JSON.stringify(out.text)+' - '+out.len+' chars, option title '+(out.optTitle?'set':'missing')+', select title '+(out.selTitle?'set':'missing')+', fits '+out.fits+' in '+Math.round(out.room)+' px');
    await ctx.close();
  }
  await b.close(); srv.close();
  if(problems.length){ console.error('Round 13612: FAIL - the Video to tag select does not say when it shortened a name:\n  '+problems.join('\n  ')); process.exit(1); }
  console.log('Round 13612: the Video to tag select shortens a name to what it shows, marks the cut, keeps both ends and carries the whole name, at 390 and 320 px');
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
