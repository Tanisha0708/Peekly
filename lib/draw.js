import {createHash} from 'node:crypto';
const valid = s=>typeof s==='string' && /^[a-zA-Z0-9_]{1,15}$/.test(s);
const numeric = id=>typeof id==='string' && /^\d{1,22}$/.test(id);
const name = p=>p?.author?.screen_name?.toLowerCase();
const day=86400000;

export function draw(handle, conversations, now=Date.now()){
  const seen=new Set(), events=[];
  for(const {status,replies} of conversations){
    if(!numeric(status?.id)||name(status)!==handle||status.author.protected)continue;
    for(const r of replies||[]){
      const who=name(r);
      const parent=r?.replying_to?.status??r?.parent_id;
      if(!valid(who)||who===handle||r.author.protected||r.reposted_by||
          !numeric(r.id)||seen.has(r.id)||parent!==status.id)continue;
      const time=Number(r.created_timestamp)*1000 || Date.parse(r.created_at);
      if(!Number.isFinite(time)||time>now||now-time>30*day)continue;
      seen.add(r.id);
      events.push({who,time,avatar:r.author.avatar_url});
    }
  }
  function pick(days){
    const counts=new Map();
    let total=0;
    for(const {who,time,avatar} of events){
      if(now-time>days*day)continue;
      const row=counts.get(who)||{handle:who,replies:0};
      if(/^https:\/\/pbs\.twimg\.com\/profile_images\/[a-zA-Z0-9_./-]+$/.test(avatar))row.avatar=avatar;
      row.replies++;
      total++;
      counts.set(who,row);
    }
    const order=(a,b)=>b.replies-a.replies||a.handle.localeCompare(b.handle,'en');
    const pool=[...counts.values()].sort(order).slice(0,20);
    // Exponential race: a weighted draw without replacement, stable per UTC day.
    for(const row of pool){
      const seed=[handle,Math.floor(now/day),row.handle].join('/');
      const x=createHash('sha256').update(seed).digest().readUInt32BE(0);
      row.key=-Math.log((x+1)/4294967297)/row.replies;
    }
    const top=pool.sort((a,b)=>a.key-b.key).slice(0,5).sort(order)
      .map(({key,...row})=>row);
    return {top,total,accounts:counts.size};
  }
  return {handle,scanned:conversations.length,7:pick(7),30:pick(30)};
}

async function read(path,signal){
  const res=await fetch('https://api.fxtwitter.com/2/'+path,{
    headers:{Accept:'application/json','User-Agent':'Peekly/2.0 (+https://peekly-opal.vercel.app)'},signal,redirect:'error'
  });
  if(!res.ok)throw Error(res.status===429?'limit':res.status===404?'missing':'http'+res.status);
  const data=await res.json();
  if(data.code && data.code!==200)throw Error('service');
  return data;
}

export async function lookup(input){
  const link=input.match(/^https:\/\/(?:www\.)?(?:x|twitter)\.com\/([\w]{1,15})\/status\/(\d{1,22})(?:[?#/].*)?$/i);
  const profile=input.match(/^(?:https?:\/\/)?(?:(?:www|mobile)\.)?(?:x|twitter)\.com\/@?(\w{1,15})\/?(?:[?#].*)?$/i);
  const handle=(link?.[1]||profile?.[1]||input.replace(/^@/,'')).toLowerCase();
  if(!valid(handle))throw Error('input');
  const signal=AbortSignal.timeout(17000);
  let ids;
  if(link)ids=[link[2]];
  else {
    const path='profile/'+handle+'/statuses?count=20';
    let timeline, alternate=false;
    try { timeline=await read(path,AbortSignal.timeout(5000)); }
    catch(error){
      if(!['missing','http500','http502','http503'].includes(error.message))throw error;
      alternate=true;
      timeline=await read(path+'&with_replies=1',AbortSignal.timeout(5000));
    }
    if(!Array.isArray(timeline.results))throw Error('timeline');
    const own=timeline=>timeline.results.flatMap(s=>s?.type==='thread'?s.statuses:[s])
      .filter(p=>numeric(p?.id)&&name(p)===handle&&!p.author.protected&&!p.reposted_by);
    let posts=own(timeline);
    if(!posts.length&&!alternate){
      const more=await read(path+'&with_replies=1',AbortSignal.timeout(5000));
      if(Array.isArray(more.results))posts=own(more);
    }
    if(!posts.length)throw Error('missing');
    ids=[...new Set(posts.filter(p=>p.replies!==0).sort((a,b)=>b.created_timestamp-a.created_timestamp).map(p=>p.id))].slice(0,6);
  }
  const results=[];
  for(let i=0;i<ids.length;i+=3){
    const group=await Promise.allSettled(ids.slice(i,i+3).map(id=>
      read('conversation/'+id,AbortSignal.any([signal,AbortSignal.timeout(5000)]))));
    results.push(...group);
    if(signal.aborted||group.some(r=>r.reason?.message==='limit'))break;
  }
  const conversations=results.map(r=>r.value).filter((c,i)=>c?.status?.id===ids[i]&&
    name(c.status)===handle&&!c.status.author.protected&&Array.isArray(c.replies));
  if(ids.length&&!conversations.length)throw Error('replies-'+(results[0]?.reason?.message||'empty'));
  return {...draw(handle,conversations),incomplete:conversations.length<ids.length};
}
