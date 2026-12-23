// Hunt: every element whose own text is wider than the box that clips it, with the cut made invisible
// (overflow hidden, text-overflow clip, no animation, no scroll). Same family as the mini title.
const {chromium}=require('/tmp/vp/node_modules/playwright');
const fs=require('fs'),http=require('http'),path=require('path');
const ROOT='/tmp/vp';
function serve(){return new Promise((res,rej)=>{const s=http.createServer((q,r)=>{try{const rel=new URL(q.url,'http://l').pathname.replace(/^\//,'')||'index.html';const f=path.join(ROOT,rel);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;r.end('nope');return;}const ext=path.extname(f);r.setHeader('content-type',ext==='.html'?'text/html; charset=utf-8':ext==='.js'?'text/javascript':'application/octet-stream');r.end(fs.readFileSync(f));}catch(e){r.statusCode=500;r.end('e');}});s.on('error',rej);s.listen(0,'127.0.0.1',()=>res(s));});}

// Round 13546 (w17): a saved moment keeps the name it was given, every chip that shows it says when it is cut, and
// a right-to-left name is cut at the end a reader starts from.
//
// Measured at 707d38cf with a 67-character chapter name: vp-marks.v1 held 67 characters and both chips painted 40 of
// them, "▶ 0:05 · A chapter name that is longer than the r" in #markList and "🔖 M7lc1UVf-VE - 0:05 A chapter name that
// is longer than the" in #momLibList378, with no title on either. The cut is in the data - cleanMarks261 does
// `m.name.slice(0, 40)` on load - so the next save writes the shortened name back.
//
// The store only keeps ids that look like a YouTube id (11 characters), so this seeds the id of the link the page itself
// loads and then loads that link: the id is the page's, not one built for the store.
const VID = 'M7lc1UVf-VE';
const SEEDS = [
  {kind:'left-to-right', name:'A chapter name that is longer than the row it has to sit in, sixty+'},
  {kind:'right-to-left', name:'\u05e9\u05dc\u05d5\u05dd \u05e2\u05d5\u05dc\u05dd \u05d6\u05d4 \u05e9\u05dd \u05e4\u05e8\u05e7 \u05d0\u05e8\u05d5\u05da \u05de\u05d0\u05d5\u05d3 \u05e9\u05e6\u05e8\u05d9\u05da \u05dc\u05d7\u05ea\u05d5\u05da \u05db\u05d0\u05df \u05d5\u05e2\u05d5\u05d3 \u05de\u05dc\u05d9\u05dd \u05db\u05d3\u05d9 \u05e9\u05d4\u05e9\u05dd \u05d9\u05d4\u05d9\u05d4 \u05d0\u05e8\u05d5\u05da \u05de\u05d0\u05d5\u05d3 \u05d1\u05d0\u05de\u05ea'}
];

(async()=>{
  const srv=await serve(); const origin='http://127.0.0.1:'+srv.address().port;
  const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
  const problems=[];
  for (const seed of SEEDS) {
  const LONG = seed.name;
  for (const W of [390, 320]) {
    const ctx=await b.newContext({viewport:{width:W,height:720},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    await ctx.addInitScript(({vid,name})=>{
      try{
        if(sessionStorage.getItem('w17-seeded')) return;
        localStorage.clear();
        localStorage.setItem('vp-tour.v1','1');
        localStorage.setItem('vp-marks.v1', JSON.stringify({[vid]:[{t:5,name:name},{t:9,name:'short'}]}));
        sessionStorage.setItem('w17-seeded','1');
      }catch(e){}
    }, {vid:VID, name:LONG});
    const p=await ctx.newPage();
    await p.goto(origin+'/',{waitUntil:'commit'});
    await p.waitForFunction(()=>window.__vpMainOk325===true,null,{timeout:60000});
    await p.waitForTimeout(1200);
    await p.fill('#linkInput','https://www.youtube.com/watch?v='+VID);
    await p.click('#loadBtn');
    await p.waitForTimeout(2500);
    await p.evaluate(()=>{ const h=document.getElementById('momentsH')||document.getElementById('notesH'); if(h){ const sec=h.closest('.sec')||h.parentElement; const t=sec&&sec.querySelector('.sec-toggle'); if(t&&sec.classList.contains('sec-collapsed')) t.click(); } });
    await p.waitForTimeout(900);
    const read=await p.evaluate((name)=>{
      const chips=Array.from(document.querySelectorAll('button.chip')).filter(b=>(b.textContent||'').includes(name.slice(0,8)));
      return chips.map(function(chip){
        const cs=getComputedStyle(chip);
        const box=chip.getBoundingClientRect();
        const tn=Array.from(chip.childNodes).find(n=>n.nodeType===3 && n.nodeValue.indexOf(name.slice(0,8))>=0);
        const idx=tn? tn.nodeValue.indexOf(name.slice(0,8)) : -1;
        function charBox(i){ if(!tn||idx<0||idx+i>=tn.nodeValue.length) return null; const r=document.createRange(); r.setStart(tn,idx+i); r.setEnd(tn,idx+i+1); const rr=r.getBoundingClientRect(); return {left:Math.round(rr.left), right:Math.round(rr.right), inside: rr.left>=box.left-1 && rr.right<=box.right+1}; }
        const r=document.createRange(); r.selectNodeContents(chip);
        const rects=Array.from(r.getClientRects()).filter(x=>x.width>0.5 && x.height>0.5);
        return {where:chip.id||chip.className, list:chip.closest('#momLibList378')?'library':'moment', text:chip.textContent||'',
                title:chip.getAttribute('title')||'', dir:cs.direction, lines:new Set(rects.map(x=>Math.round(x.top))).size,
                h:Math.round(box.height), w:Math.round(box.width), first:charBox(0), last:charBox(name.length-1)};
      });
    }, LONG);
    if(!read.length){ problems.push(seed.kind+' '+W+' px: no chip paints the moment name'); await ctx.close(); continue; }
    read.forEach(function(c){
      const tag = seed.kind+' '+W+' px ['+c.list+' chip]';
      if(!c.text.includes(LONG)) problems.push(tag+': the chip paints '+JSON.stringify(c.text.slice(0,60))+' ('+c.text.length+' chars) of a '+LONG.length+'-character name');
      if(c.title.indexOf(LONG) < 0) problems.push(tag+': the chip carries no title with the full name (title '+JSON.stringify(c.title)+')');
      if(c.lines > 1) problems.push(tag+': the chip takes '+c.lines+' text lines - it grew past one line');
      // The moment chip holds the name and nothing else, so it takes the name's own direction; a right-to-left name is then
      // cut at its end, which is the side a reader of that name starts from. The library chip is a mixed line by design
      // (video, time, name) and keeps the page's direction; its whole name is in the title.
      if(seed.kind === 'right-to-left' && c.list === 'moment'){
        if(c.dir !== 'rtl') problems.push(tag+': the chip lays a right-to-left name out left-to-right ('+c.dir+')');
        if(c.first && !c.first.inside) problems.push(tag+': the chip hides the first character of the name ('+JSON.stringify(c.first)+' against a box '+c.w+' px wide) - it cut the end the name starts from');
        if(c.last && c.last.inside && c.first && !c.first.inside) problems.push(tag+': the chip hides the first character of the name ('+JSON.stringify(c.first)+')');
      }
      console.log(tag+': '+c.text.length+' chars, title '+(c.title?'set':'missing')+', dir '+c.dir+', '+c.w+' px wide, '+c.h+' px tall, '+c.lines+' text line(s)'+(c.first?', first char '+(c.first.inside?'inside':'OUTSIDE')+', last char '+(c.last&&c.last.inside?'inside':'cut'):''));
    });
    await ctx.close();
  }
  }
  await b.close(); srv.close();
  if(problems.length){ console.error('Round 13546: FAIL - a saved moment is shortened, cut at the wrong end, or its chip does not say so:\n  '+problems.join('\n  ')); process.exit(1); }
  console.log('Round 13546: a 67-character moment name is painted whole by every chip, carries its full name in the title, no chip grows past one line at 390 and 320 px, and a right-to-left name is laid out and cut at its own end');
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
