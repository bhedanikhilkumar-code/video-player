// Hunt: every element whose own text is wider than the box that clips it, with the cut made invisible
// (overflow hidden, text-overflow clip, no animation, no scroll). Same family as the mini title.
const {chromium}=require('/tmp/vp/node_modules/playwright');
const fs=require('fs'),http=require('http'),path=require('path');
const ROOT='/tmp/vp';
function serve(){return new Promise((res,rej)=>{const s=http.createServer((q,r)=>{try{const rel=new URL(q.url,'http://l').pathname.replace(/^\//,'')||'index.html';const f=path.join(ROOT,rel);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;r.end('nope');return;}const ext=path.extname(f);r.setHeader('content-type',ext==='.html'?'text/html; charset=utf-8':ext==='.js'?'text/javascript':'application/octet-stream');r.end(fs.readFileSync(f));}catch(e){r.statusCode=500;r.end('e');}});s.on('error',rej);s.listen(0,'127.0.0.1',()=>res(s));});}


// Round 13594 (w17): the On this day chip paints the name the person gave, whole, and keeps the age.
const VID='M7lc1UVf-VE';
const LONG='A name I gave this video that is much longer than the chip that shows it, sixty+';
(async()=>{
  const srv=await serve(); const origin='http://127.0.0.1:'+srv.address().port;
  const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
  const problems=[];
  for (const W of [390,320]) {
    const ctx=await b.newContext({viewport:{width:W,height:720},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    await ctx.addInitScript(({vid,name})=>{
      try{
        if(sessionStorage.getItem('w17od')) return;
        localStorage.clear();
        localStorage.setItem('vp-tour.v1','1');
        var prefs={customNames480:{}}; prefs.customNames480[vid]=name;
        localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
        var yr=new Date(); yr.setFullYear(yr.getFullYear()-1);
        localStorage.setItem('vp-library.v1', JSON.stringify({hist:[{id:vid,title:'Stored title',ts:yr.getTime()}], favs:[], queue:[], later:[]}));
        sessionStorage.setItem('w17od','1');
      }catch(e){}
    }, {vid:VID,name:LONG});
    const p=await ctx.newPage();
    await p.goto(origin+'/',{waitUntil:'commit'});
    await p.waitForFunction(()=>window.__vpMainOk325===true,null,{timeout:60000});
    await p.waitForTimeout(1500);
    const out=await p.evaluate((NAME_HEAD)=>{
      document.querySelectorAll('details').forEach(d=>{d.open=true;});
      const chips=[...document.querySelectorAll('button.chip')].filter(b=>/▶/.test(b.textContent||'') && (b.textContent||'').includes(NAME_HEAD));
      if(!chips.length) return {err:'no On this day chip'};
      const c=chips[0], box=c.getBoundingClientRect();
      const r=document.createRange(); r.selectNodeContents(c);
      const rects=Array.from(r.getClientRects()).filter(x=>x.width>0.5&&x.height>0.5);
      return {text:c.textContent||'', title:c.getAttribute('title')||'', aria:c.getAttribute('aria-label')||'', lines:new Set(rects.map(x=>Math.round(x.top))).size, w:Math.round(box.width), h:Math.round(box.height)};
    }, LONG.slice(0,20));
    if(out.err){ problems.push(W+' px: '+out.err); await ctx.close(); continue; }
    if(out.text.indexOf(LONG) < 0) problems.push(W+' px: the chip paints '+JSON.stringify(out.text)+' - the name is cut');
    if(out.title.indexOf(LONG) < 0) problems.push(W+' px: the chip carries no title with the whole name (title '+JSON.stringify(out.title)+')');
    if(!/ago/.test(out.text)) problems.push(W+' px: the chip lost the age it sits beside ('+JSON.stringify(out.text)+')');
    console.log(W+' px: '+JSON.stringify(out.text)+' - '+out.text.length+' chars, title '+(out.title?'set':'missing')+', '+out.lines+' line(s), '+out.w+'x'+out.h);
    await ctx.close();
  }
  await b.close(); srv.close();
  if(problems.length){ console.error('Round 13594: FAIL - the On this day chip cuts the name it was given:\n  '+problems.join('\n  ')); process.exit(1); }
  console.log('Round 13594: the On this day chip paints the whole name it was given, carries it in a title, and keeps the age, at 390 and 320 px');
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
