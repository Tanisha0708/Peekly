'use strict';
const offline = document.documentElement.hasAttribute('data-offline');
const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const on = (selector,fn) => $$(selector).forEach(item=>item.addEventListener('click',fn));
const node = (type,content,cls) => {
  const el = document.createElement(type);
  if (content !== undefined) el.textContent = content;
  if (cls) el.className = cls;
  return el;
};
const plural = (n,one,many=one+'s')=>n+' '+(n===1?one:many);
const demoRows = entries => entries.map(([handle,replies,extra])=>({handle,replies:replies+extra,private:false}));
const demo = {
  demo:true, handle:'peekly_demo',scanned:94,
  30:{total:88,top:demoRows([['maya_doodles',16,8],['chaiwithdev',12,6],['noor_sketch',9,5],['samsloop',7,4],['riverinblue',5,3]])},
  7:{total:26,top:demoRows([['chaiwithdev',6,2],['maya_doodles',4,2],['samsloop',3,2],['noor_sketch',2,1],['littlepixel',1,1]])}
};
let current, days = 30;
const modal = $('#modal');
modal.addEventListener('close',()=>{
  $('#copy').replaceChildren();
  $('#confirm').hidden=false;
  modal.classList.remove('card-dialog');
});
function popup(title,paragraphs,action) {
  $('#modal-title').textContent=title;
  $('#copy').replaceChildren(...paragraphs.map(p=>node('p',p)));
  $('#confirm').textContent=action?'Try the demo':'Got it';
  $('#confirm').onclick=()=>{modal.close(); if(action) action();};
  modal.showModal();
}
on('.close',()=>modal.close());
on('[data-scoring]',()=>popup('How we pick',[$('#method').textContent]));
on('[data-terms]',()=>popup('Terms of use',[
  'Use Peekly with your own X account. This independent tool ranks a sample of interactions. It cannot identify silent visitors or determine anyone’s intent.',
  'Respect others’ privacy. Only share information you have permission to share. Do not use these results to harass or accuse anyone.',
  'Results depend on FxTwitter availability and may be incomplete. X’s terms apply when using X.'
]));
on('[data-privacy]',()=>popup('Privacy at Peekly',[
  'Peekly sends a public handle or post ID to FxTwitter to sample public replies. We use no X sign-in, login cookies or private messages.',
  'The hosting provider may log requests and cache public results briefly. Profile photos load from X’s image servers. Sharing opens an editable draft on X.'
]));
function menu(open) {
  $('#menu').setAttribute('aria-expanded',String(open));
  $('#nav').classList.toggle('show',open);
}
on('#menu',()=>menu(!$('#nav').classList.contains('show')));
on('nav a,nav button',()=>menu(false));
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false);});
document.addEventListener('click',e=>{if(!e.target.closest('header')) menu(false);});

const headerContent = $('#header-action').cloneNode(true);
function home() {
  current=null;
  $('#people').replaceChildren();
  $('#handle').textContent=$('#summary').textContent=$('#coverage').textContent='';
  $('#reveal').checked=false;
  $('#report').hidden=true;
  $('#landing').hidden=false;
  $('#header-action').replaceChildren(...headerContent.cloneNode(true).childNodes);
  document.title='Peekly — Your top 5 on X';
  history.replaceState(null,'',offline?'#':location.pathname);
  window.scrollTo({top:0,behavior:'instant'});
}
on('#back',home);
const query=$('#query');
on('[data-connect]',()=>{if(current)home();query.focus();});
let pending;
on('[data-demo]',()=>{pending?.abort();show(demo);});
query.addEventListener('keydown',e=>{if(e.key==='Enter')$('#find').click();});
on('#find',async()=>{
 const q=query.value.trim().split(/[?#]/)[0];
 const feedback=$('#feedback'),btn=$('#find');
 if(!q){feedback.textContent='Enter your X username or a public X post link.';query.focus();return;}
 pending=new AbortController();
 btn.disabled=true;btn.textContent='Looking…';
 feedback.textContent='Checking public conversations…';
 try{
   const res=await fetch('/api/peek?q='+encodeURIComponent(q),{signal:AbortSignal.any([pending.signal,AbortSignal.timeout(23000)])});
   const data=await res.json();
   if(!res.ok){if(data.stage && data.error==='service'){feedback.textContent='FxTwitter '+data.stage+' unavailable ('+data.reason+'). Try a public post link.';return;}throw Error(data.error);}
   feedback.textContent='';show(data);
 }catch(e){
   const errors={missing:'FxTwitter returned no usable posts. Paste a link to a public post with replies instead.',limit:'FxTwitter is busy. Please try again later.',input:'Enter an @username, X profile URL or public post link.'};
   feedback.textContent=pending.signal.aborted?'':errors[e.message]||'Couldn’t read these replies from FxTwitter. Try a public X post link or retry later.';
 }finally{if(feedback.textContent && !current)$('#circle').open=true;btn.disabled=false;btn.textContent='Reveal my five';pending=null;}
});
on('#import',async()=>{
 const handles=[...new Set(($('#list').value.match(/@[a-z0-9_]{1,15}\b/gi)||[]).map(h=>h.slice(1).toLowerCase()))].slice(0,20);
 if(!handles.length){$('#list-error').textContent='Paste the names with an @ before each one.';return;}
 pending?.abort();
 const date=Math.floor(Date.now()/86400000);
 const rows=await Promise.all(handles.map(async(handle,i)=>{
   const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(date+'/'+handle));
   const u=(new DataView(bytes).getUint32(0)+1)/4294967297;
   return {handle,position:i+1,key:-Math.log(u)/(handles.length-i)};
 }));
 const top=rows.sort((a,b)=>a.key-b.key).slice(0,5).sort((a,b)=>a.position-b.position);
 $('#list').value='';$('#list-error').textContent='';
 show({imported:true,30:{top,total:rows.length}});
});
on('[data-period]',e=>{days=Number(e.currentTarget.dataset.period);render();});
function show(report) {
  current=report;
  days=30;
  $('#reveal').checked=false;
  $('#landing').hidden=true;
  $('#report').hidden=false;
  $('#source').textContent=current.demo?'Demo · Sample data':'Daily draw';
  $('#handle').textContent=current.imported?'Your ranked list':'@'+current.handle;
  if(current.imported)$('#source').textContent='List draw';
  $('.switch').hidden=!!current.imported;
  $('[data-scoring]').hidden=!!current.imported;
  $('#back').textContent=current.demo?'Exit demo':'Clear results';
  $('#header-action').textContent='New search';
  document.title=(current.demo?'Demo':'Your results')+' — Peekly';
  render();
  window.scrollTo({top:0,behavior:'instant'});
  $('#report-title').focus({preventScroll:true});
}
function render() {
  const {top,total}=current[days];
  $$('[data-period]').forEach(btn=>btn.setAttribute('aria-pressed',String(+btn.dataset.period===days)));
  $('#summary').textContent=current.imported?plural(total,'account')+' in your list':plural(total,'sampled reply','sampled replies');
  $('#report-title').textContent=top.length?'Today’s '+plural(top.length,'pick'):'No picks yet';
  $('#empty').hidden=top.length>0;
  $('#report .actions').hidden=$('#names').hidden=!top.length;
  $('#status').textContent='';
  $('#people').replaceChildren(...top.map((row,i)=>{
    const li=node('li');
    const person=node('div',undefined,'person');
    const name=node(current.demo?'strong':'a','@'+row.handle);
    if(!current.demo) {
      name.href='https://x.com/'+row.handle;
      name.target='_blank';
      name.rel='noreferrer';
      name.replaceChildren(node('strong','@'+row.handle));
    }
    person.append(name,node('small',current.imported?'List rank #'+row.position:plural(row.replies,'reply','replies')));
    const avatar=node('span',row.handle[0].toUpperCase(),'avatar');
    if(row.avatar){
      const img=node('img');img.alt='';img.referrerPolicy='no-referrer';
      img.onerror=()=>img.remove();img.src=row.avatar;avatar.append(img);
    }
    avatar.setAttribute('aria-hidden','true');
    li.append(node('span',i+1,'rank'),avatar,person,node('b',row.replies??'','count'));
    return li;
  }));
  $('#coverage').textContent=current.imported?'Weighted by the order you pasted. No reply counts or profile visits measured.':(current.demo?'Sample data. ':plural(current.scanned,'conversation')+' checked. ')+(current.incomplete?'Partial results. ':'')+'Weighted daily draw based on replies. Profile visits aren’t measured.';
}
function labelFor(row,i) {
  if(!$('#reveal').checked) return 'Account '+(i+1);
  return row.private?'Private account':'@'+row.handle;
}
on('#share',()=>{
  const {top}=current[days];
  const title=current.imported?'My daily circle picks':(current.demo?'Peekly demo · Sample picks · ':'Daily picks · ')+top.length+' on X · '+days+' days';
  const lines=top.map((row,i)=> {
    const label=labelFor(row,i);
    return (i+1)+'. '+(current.demo ? label.replace('@','') : label)+(current.imported?'':' · '+row.replies);
  });
  const params=new URLSearchParams({text:[title,...lines,current.imported?'Drawn from my own list via Peekly':'Daily draw by reply count via Peekly'].join('\n')});
  if(!offline && !['127.0.0.1','localhost'].includes(location.hostname)) params.set('url', location.origin);
  window.open('https://x.com/intent/tweet?'+params,'_blank','noopener,noreferrer');
});
on('#download',async()=>{
  const report=current;
  try {
    await document.fonts.ready;
    const logo=$('.logo img');
    await logo.decode();
    if (!current || report!==current) return;
    const {top}=current[days];
    const canvas=node('canvas');
    canvas.width=1080;canvas.height=480+top.length*142;
    const ctx=canvas.getContext('2d');
    const ink='#17161c';
    function type(text,x,y,size,color=ink,bold=true) {
      ctx.font=(bold?'700 ':'400 ')+size+'px DM, sans-serif';
      ctx.fillStyle=color;
      ctx.fillText(text,x,y);
    }
    ctx.fillStyle='#fcfaff';ctx.fillRect(0,0,1080,canvas.height);
    ctx.drawImage(logo,63,57,79,79);type('Peekly',154,116,54);
    type(current.imported?'LIST DRAW':current.demo?'DEMO · SAMPLE DATA':'LAST '+days+' DAYS',670,110,30,'#7743d9');
    type((current.demo?'Sample picks · ':'Daily picks · ')+top.length+' on X',66,240,86);
    type(current.imported?'Selected from my ranked list':'Weighted by replies  /  '+days+' days',71,300,38,'#514b61',false);
    top.forEach((r,i)=>{
      const y=345+i*142;
      ctx.fillStyle=['#e6d9ff','#fff0bc','#ffdee6','#d4f6e9','#dcf0ff'][i];
      ctx.beginPath();ctx.roundRect(66,y,948,122,31);ctx.fill();
      type('#'+(i+1),103,y+77,44);type(labelFor(r,i),210,y+77,46);
      ctx.textAlign='right';type(current.imported?'#'+r.position:String(r.replies),965,y+77,48);ctx.textAlign='left';
    });
    type(current.imported?'Drawn from a pasted list. Numbers show original list rank.':'Based on interactions only. Profile visits aren’t measured.',71,canvas.height-63,31,'#514b61',false);
    const preview=node('img',undefined,'card-preview');
    preview.src=canvas.toDataURL('image/png');
    preview.alt='Ranking card for the last '+days+' days';
    const a=node('a','Download PNG','btn dark');
    a.download='peekly-'+(current.demo?'demo-':'')+days+'-days.png';
    a.href=preview.src;
    $('#modal-title').textContent='Your card';
    $('#copy').replaceChildren(preview,a,node('p','On mobile, you can also press and hold the image to save it.'));
    $('#confirm').hidden=true;
    modal.classList.add('card-dialog');
    modal.showModal();
  } catch {$('#status').textContent='Your browser couldn’t save this image. Try a different browser.';}
});
window.addEventListener('pagehide',()=>{if(current)home();});
(async()=>{
  if (location.hash==='#privacy' || location.hash==='#terms') {
    $(location.hash==='#privacy'?'[data-privacy]':'[data-terms]').click();
  }
})();
