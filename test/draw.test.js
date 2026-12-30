import {test} from 'node:test';
import assert from 'node:assert/strict';
import {draw,lookup} from '../lib/draw.js';
const now=Date.now();
const post=(id,name,age=1)=>({id:String(id),author:{screen_name:name},created_timestamp:now/1000-age*86400,replying_to:{status:'1'}});
const status=post(1,'owner');
const sample=replies=>draw('owner',[{status,replies}],now);
test('counts only direct, public, unique replies in the selected window',()=>{
 const d=sample([post(2,'alice'),post(2,'alice'),post(3,'Alice',9),post(4,'bob',32),post(5,'owner'),
 {...post(6,'else'),parent_id:'7',replying_to:null},{...post(7,'private'),author:{screen_name:'hidden',protected:true}}]);
 assert.equal(d[7].total,1);assert.deepEqual(d[30].top,[{handle:'alice',replies:2}]);
 assert.equal(sample([])[7].top.length,0);
});
test('five unique picks from the top twenty, repeated engagement increases selection',()=>{
 const replies=Array.from({length:22},(_,i)=>post(i+10,'u'+i));
 for(let i=0;i<18;i++)replies.push(post(100+i,'regular'));
 const d=sample(replies);
 assert.deepEqual(d,sample(replies));
 assert.equal(new Set(d[30].top.map(r=>r.handle)).size,5);
 let hits=0;
 for(let i=0;i<100;i++){
 const x=draw('owner',[{status,replies:replies.map(p=>({...p,created_timestamp:(now+i*86400000)/1000-1}))}],now+i*86400000);
 if(x[7].top[0].handle==='regular')hits++;
 }
 assert.ok(hits>80);
});
test('timeline and link lookup work without credentials',async t=>{
 t.mock.method(globalThis,'fetch',async url=>Response.json(url.includes('profile/')?{results:[status]}:{status,replies:[post(2,'friend')]}));
 for(const q of ['@Owner','https://x.com/owner/status/1?s=2'])assert.equal((await lookup(q))[7].top[0].handle,'friend');
 await assert.rejects(lookup('https://other.org'),/input/);
});
test('provider failure never returns made-up data',async t=>{
 t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:429}));
 await assert.rejects(lookup('owner'),/limit/);
});
test('retries temporary upstream errors using the alternate timeline',async t=>{
 t.mock.method(globalThis,'fetch',async url=>{
 if(url.includes('conversation/'))return Response.json({status,replies:[post(2,'friend')]});
 return url.includes('with_replies=1')?Response.json({results:[status]}):new Response(null,{status:500});
 });
 assert.equal((await lookup('owner'))[30].total,1);
});
test('X profile URLs use the same timeline as handles',async t=>{
 t.mock.method(globalThis,'fetch',async url=>{
   if(url.includes('conversation/'))return Response.json({status,replies:[post(2,'friend')]});
   assert.match(url,/\/profile\/owner\/statuses/);
   return Response.json({results:[status]});
 });
 for(const q of ['https://x.com/Owner','https://www.x.com/Owner/?s=21','twitter.com/owner','x.com/@owner']){
   assert.equal((await lookup(q))[30].top[0].handle,'friend');
 }
 await assert.rejects(lookup('https://x.com.other.org/owner'),/input/);
});
test('uses expanded timeline when first page contains no original posts',async t=>{
 t.mock.method(globalThis,'fetch',async url=>Response.json(url.includes('conversation/')?{status,replies:[post(2,'friend')]}:{results:url.includes('with_replies=1')?[status]:[]}));
 assert.equal((await lookup('owner'))[30].total,1);
});
