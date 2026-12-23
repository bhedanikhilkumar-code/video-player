// Hunt: every element whose own text is wider than the box that clips it, with the cut made invisible
// (overflow hidden, text-overflow clip, no animation, no scroll). Same family as the mini title.
const {chromium}=require('/tmp/vp/node_modules/playwright');
const fs=require('fs'),http=require('http'),path=require('path');
const ROOT='/tmp/vp';
function serve(){return new Promise((res,rej)=>{const s=http.createServer((q,r)=>{try{const rel=new URL(q.url,'http://l').pathname.replace(/^\//,'')||'index.html';const f=path.join(ROOT,rel);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;r.end('nope');return;}const ext=path.extname(f);r.setHeader('content-type',ext==='.html'?'text/html; charset=utf-8':ext==='.js'?'text/javascript':'application/octet-stream');r.end(fs.readFileSync(f));}catch(e){r.statusCode=500;r.end('e');}});s.on('error',rej);s.listen(0,'127.0.0.1',()=>res(s));});}

// Round 13520 (w17): a playlist name longer than the row is not shortened on the way in, and the row says it is cut.
//
// The store keeps the whole name - measured at b12f4403 with a 66-character name: vp-playlists.v1 holds 66 characters and
// #plList painted 40, cut mid-word, with no title and no aria-label carrying the rest. The slice is in the data, on the
// read path, so the next save writes the shortened name back.
//
// This guard seeds a 66-character name before boot and asks the painted row three things: it holds the whole name, it
// carries the whole name in its title, and it stays one line tall. The height check is the one main asked for - a name
// must not make the row grow at 320 any more than at 390.
const LONG = 'A really long playlist name that keeps going past sixty characters';

(async()=>{
  const srv=await serve(); const origin='http://127.0.0.1:'+srv.address().port;
  const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
  const problems=[];
  for (const W of [390, 320]) {
    const ctx=await b.newContext({viewport:{width:W,height:720},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    await ctx.addInitScript((name)=>{
      try{
        localStorage.clear();
        localStorage.setItem('vp-tour.v1','1');
        localStorage.setItem('vp-playlists.v1', JSON.stringify([
          {name:name, items:[{id:'aaaaaaaaaaa',title:'one'}]},
          {name:'short', items:[{id:'bbbbbbbbbbb',title:'two'}]}
        ]));
      }catch(e){}
    }, LONG);
    const p=await ctx.newPage();
    await p.goto(origin+'/',{waitUntil:'commit'});
    await p.waitForFunction(()=>window.__vpMainOk325===true,null,{timeout:60000});
    await p.waitForTimeout(1200);
    const read=await p.evaluate(()=>{
      const list=document.getElementById('plList');
      if(!list) return {err:'no #plList'};
      const rows=[...list.querySelectorAll('li')].filter(li=>li.querySelector('.pl-name'));
      if(!rows.length) return {err:'no playlist rows'};
      const nameEl=rows[0].querySelector('.pl-name');
      const shortRow=rows[1]||null;
      const cs=getComputedStyle(nameEl);
      return {
        text: nameEl.textContent||'',
        title: nameEl.getAttribute('title')||'',
        aria: nameEl.getAttribute('aria-label')||'',
        lines: nameEl.getClientRects().length,
        spanH: Math.round(nameEl.getBoundingClientRect().height),
        lineH: Math.round(parseFloat(cs.lineHeight)||0),
        shortLines: shortRow ? (shortRow.querySelector('.pl-name')||{getClientRects:()=>[1]}).getClientRects().length : null,
        scrollW: nameEl.scrollWidth, clientW: nameEl.clientWidth,
        whiteSpace: cs.whiteSpace, textOverflow: cs.textOverflow, overflow: cs.overflow,
      };
    });
    if(read.err){ problems.push(W+' px: '+read.err); await ctx.close(); continue; }
    const whole = read.text.includes(LONG);
    if(!whole) problems.push(W+' px: the row paints '+JSON.stringify(read.text.slice(0,50))+' ('+read.text.length+' chars) of a '+LONG.length+'-character name');
    if(read.title !== read.text && read.title !== LONG) problems.push(W+' px: the row carries no title with the full name (title '+JSON.stringify(read.title)+')');
    if(read.lineH && read.spanH > read.lineH * 1.5) problems.push(W+' px: the name is '+read.spanH+' px tall at a '+read.lineH+' px line - the row grew to more than one line');
    console.log(W+' px: painted '+read.text.length+' chars, title '+(read.title?'set':'missing')+', '+read.lines+' line(s), span '+read.spanH+' px at line-height '+read.lineH+', text '+read.scrollW+' in '+read.clientW+', '+read.whiteSpace+'/'+read.textOverflow);
    await ctx.close();
  }
  await b.close(); srv.close();
  if(problems.length){ console.error('Round 13520: FAIL - the playlist row shortens a name it was given:\n  '+problems.join('\n  ')); process.exit(1); }
  console.log('Round 13520: a 66-character playlist name is painted whole, carries its full name in the title, and the row stays one line tall at 390 and 320 px');
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
