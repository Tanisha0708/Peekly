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
const demoRows = entries => entries.map(([handle,replies,mentions])=>({handle,replies,mentions,private:false}));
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
const messages = {
  setup:['X sign-in isn’t configured yet','This site needs X API credentials to load real results. You can explore the full demo now.'],
  domain:['Open the configured site','The sign-in domain differs from the app’s registered address. Open the main site and try again.'],
  expired:['Your sign-in expired','Connect again in this tab with cookies enabled.'],
  cancel:['Connection cancelled','You can try again whenever you’re ready.'],
  credits:['X API credits unavailable','This site has run out of X API credits. You can still try the demo.'],
  access:['X denied access','The app may need permission to read mentions. Try again later.'],
  auth:['Couldn’t connect to X','Please reconnect. If that fails, the site owner should check the X app credentials.'],
  limit:['X needs a break','The X API rate limit was reached. Try again later.'],
  service:['Couldn’t load your results','Check your connection and try again in a few minutes.']
};
function popup(title,paragraphs,action) {
  $('#modal-title').textContent=title;
  $('#copy').replaceChildren(...paragraphs.map(p=>node('p',p)));
  $('#confirm').textContent=action?'Try the demo':'Got it';
  $('#confirm').onclick=()=>{modal.close(); if(action) action();};
  modal.showModal();
}
function handleError(key) {
  const [title,body] = Object.hasOwn(messages,key)?messages[key]:messages.service;
  popup(title,[body],()=>show(demo));
}
on('.close',()=>modal.close());
on('[data-scoring]',()=>popup('How we rank',[$('#method').textContent]));
on('[data-terms]',()=>popup('Terms of use',[
  'Use Peekly with your own X account. This independent tool ranks a sample of interactions. It cannot identify silent visitors or determine anyone’s intent.',
  'Respect others’ privacy. Only share information you have permission to share. Do not use these results to harass or accuse anyone.',
  'Results depend on X API availability and may be incomplete. X’s terms apply when using X.'
]));
on('[data-privacy]',()=>popup('Privacy at Peekly',[
  'X handles sign-in. We request read-only access to your account and posts. We use an access token during the request to read your profile and up to 100 recent mentions, including replies. We discard the token after the request.',
  'We use temporary encrypted cookies for sign-in (up to 10 minutes) and to deliver your results (up to 90 seconds). The page keeps the displayed results in memory. We have no results database or analytics scripts. Your hosting provider may keep technical request logs.',
  'Sharing opens a draft on X. Handles are hidden unless you choose to include public ones. Downloaded cards remain on your device. Remove app access anytime in X settings under Security and account access → Apps and sessions → Connected apps.'
]));
function menu(open) {
  $('#menu').setAttribute('aria-expanded',String(open));
  $('#nav').classList.toggle('show',open);
}
on('#menu',()=>menu(!$('#nav').classList.contains('show')));
on('nav a,nav button',()=>menu(false));
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false);});
document.addEventListener('click',e=>{if(!e.target.closest('header')) menu(false);});

async function api(op) {
  const response = await fetch('/api/peek',{method:'POST',headers:{'X-Peekly':op},cache:'no-store',signal:AbortSignal.timeout(12000)});
  const data = await response.json();
  if(data.error==='setup' && data.issues?.length)
    messages.setup=['Check Vercel production settings', data.issues.join('. ')+'. Save the changes in Production and redeploy.'];
  if (!response.ok) throw new Error(data.error || 'service');
  return data;
}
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
on('[data-connect]',async e=>{
  if(current && !current.demo) return home();
  if(offline) return popup('Offline preview',['This copy uses sample data. Run the full project with X credentials to see real interactions.'],()=>show(demo));
  const btn = e.currentTarget;
  const old = btn.cloneNode(true);
  btn.textContent='Connecting…';
  btn.disabled=true;
  try {
    const data = await api('connect');
    location.assign(data.url);
  } catch (err) {handleError(err.message);}
  finally {btn.disabled=false;btn.replaceChildren(...old.childNodes);}
});
on('[data-demo]',()=>show(demo));
on('[data-period]',e=>{days=Number(e.currentTarget.dataset.period);render();});
function show(report) {
  current=report;
  days=30;
  $('#reveal').checked=false;
  $('#landing').hidden=true;
  $('#report').hidden=false;
  $('#source').textContent=current.demo?'Demo · Sample data':'X activity';
  $('#handle').textContent='@'+current.handle;
  $('#back').textContent=current.demo?'Exit demo':'Clear results';
  if(!current.demo) $('#header-action').textContent='Clear results';
  document.title=(current.demo?'Demo':'Your results')+' — Peekly';
  render();
  window.scrollTo({top:0,behavior:'instant'});
  $('#report-title').focus({preventScroll:true});
}
function render() {
  const {top,total}=current[days];
  $$('[data-period]').forEach(btn=>btn.setAttribute('aria-pressed',String(+btn.dataset.period===days)));
  $('#summary').textContent=plural(total,'interaction');
  $('#report-title').textContent=top.length?'Your top '+top.length+' on X':'Your X interactions';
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
    person.append(name,node('small',plural(row.replies,'reply','replies')+' · '+plural(row.mentions,'mention')));
    const avatar=node('span',row.handle[0].toUpperCase(),'avatar');
    avatar.setAttribute('aria-hidden','true');
    li.append(node('span',i+1,'rank'),avatar,person,node('b',row.replies+row.mentions,'count'));
    return li;
  }));
  $('#coverage').textContent=(current.demo?'Illustrative results. ': 'Checked '+plural(current.scanned,'recent post')+'. ')+
    (current.capped?'Sample limited to the latest 100 posts. ':'')+
    (current.incomplete?'Some posts were unavailable. ':'')+'Profile visits aren’t measured.';
}
function labelFor(row,i) {
  if(!$('#reveal').checked) return 'Account '+(i+1);
  return row.private?'Private account':'@'+row.handle;
}
on('#share',()=>{
  const {top}=current[days];
  const title=(current.demo?'Peekly demo · Sample top ':'My top ')+top.length+' on X · '+days+' days';
  const lines=top.map((row,i)=> {
    const label=labelFor(row,i);
    return (i+1)+'. '+(current.demo ? label.replace('@','') : label)+' · '+(row.replies+row.mentions);
  });
  const params=new URLSearchParams({text:[title,...lines,'Ranked by replies and mentions via Peekly'].join('\n')});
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
    type(current.demo?'DEMO · SAMPLE DATA':'LAST '+days+' DAYS',670,110,30,'#7743d9');
    type((current.demo?'Sample top ':'My top ')+top.length+' on X',66,240,86);
    type('Replies and mentions  /  '+days+' days',71,300,38,'#514b61',false);
    top.forEach((r,i)=>{
      const y=345+i*142;
      ctx.fillStyle=['#e6d9ff','#fff0bc','#ffdee6','#d4f6e9','#dcf0ff'][i];
      ctx.beginPath();ctx.roundRect(66,y,948,122,31);ctx.fill();
      type('#'+(i+1),103,y+77,44);type(labelFor(r,i),210,y+77,46);
      ctx.textAlign='right';type(String(r.replies+r.mentions),965,y+77,48);ctx.textAlign='left';
    });
    type('Based on interactions only. Profile visits aren’t measured.',71,canvas.height-63,31,'#514b61',false);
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
  if(offline) return;
  const params=new URLSearchParams(location.search);
  if(params.has('results') || params.has('error')) history.replaceState(null,'',offline?'#':location.pathname);
  if(params.has('error')) handleError(params.get('error'));
  else if(params.has('results')) {
    try {show(await api('report'));} catch (err) {handleError(err.message);}
  }
})();
