import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
import peek from '../api/peek.js';
import callback from '../api/callback.js';
import {rank} from '../lib/ranking.js';
import {config,cookie,readCookie} from '../lib/session.js';

const now = Date.now();
const me = {id:'1',username:'user'};
const users = ['alice','bob','cat','dee','el','fin'].map((username,i)=>({id:String(i+2),username,protected:i===1}));
function post(id,author,days=1,other={}) {
  return {id:String(id),author_id:String(author),created_at:new Date(now-days*86400000).toISOString(),...other};
}
function feed(data) {return {data,includes:{users},meta:{result_count:data.length}};}
const env = {X_CLIENT_ID:'example',X_CLIENT_SECRET:'unused',APP_URL:'https://example.org',SESSION_SECRET:randomBytes(32).toString('hex')};
Object.assign(process.env,env);
const cfg = config();
test('counts direct replies once and omits reposts, self-posts, duplicates and old posts',()=>{
  const r=rank(me,feed([
    post(1,2,0,{in_reply_to_user_id:'1'}),post(2,2,10),post(3,3,7),post(4,3,31),
    post(5,2,1,{referenced_tweets:[{type:'retweeted'}]}),post(6,1),post(2,2,10)
  ]),now);
  assert.equal(r[30].total,3);
  assert.equal(r[7].total,2);
  assert.deepEqual(r[30].top[0],{handle:'alice',private:false,replies:1,mentions:1});
  assert.equal(r[7].top[1].private,true);
});
test('ranks by count, recency and alphabetical handle, retaining five',()=>{
  const r=rank(me,feed([post(1,7),post(2,3),post(3,2),post(4,4),post(5,5,0),post(6,6,3)]),now);
  assert.deepEqual(r[7].top.map(t=>t.handle),['dee','alice','bob','cat','fin']);
  assert.equal(r[7].total,6);
});
test('reports no interactions and incomplete or capped responses honestly',()=>{
  assert.deepEqual(rank(me,{meta:{result_count:0}},now)[7].top,[]);
  const r=rank(me,feed(Array.from({length:102},(_,i)=>post(i,9))),now);
  assert.equal(r.incomplete,true);assert.equal(r.capped,true);assert.equal(r.scanned,100);
  assert.equal(r[30].total,0);
});
test('private by default when account visibility is unavailable',()=>{
  const input=feed([post(1,2)]);
  input.includes={users:[{id:'2',username:'alice'}]};
  assert.equal(rank(me,input,now)[7].top[0].private,true);
});
test('rejects missing, altered, expired and wrong-purpose cookies',()=>{
  const data={handle:'alice'};
  const saved=cookie(cfg,'result',data,90);
  assert.match(saved,/HttpOnly.*SameSite=Lax.*Secure/);
  const read=value=>readCookie({headers:{cookie:value}},cfg,'result');
  assert.deepEqual(read(saved),data);
  assert.equal(read(''),null);
  assert.equal(read(saved.replace('result=','result=0')),null);
  assert.equal(read(cookie(cfg,'result',data,-1)),null);
  assert.equal(read(cookie(cfg,'flow',data,90).replace('flow=','result=')),null);
});
function response() {
  return {headers:{},setHeader(k,v){this.headers[k]=v;},end(v){this.body=v;}};
}
function api(op,cookies='',origin=cfg.origin) {
  const res=response();
  peek({method:'POST',headers:{origin,cookie:cookies,'x-peekly':op}},res);
  return res;
}
function start() {
  const res=api('connect');
  const url=new URL(JSON.parse(res.body).url);
  assert.equal(url.origin,'https://x.com');
  assert.equal(url.searchParams.get('scope'),'tweet.read users.read');
  assert.equal(url.searchParams.get('redirect_uri'),cfg.callback);
  assert.equal(url.searchParams.get('code_challenge_method'),'S256');
  return {url:'/api/callback?code=example&state='+url.searchParams.get('state'),method:'GET',
    headers:{cookie:res.headers['Set-Cookie'][0].split(';')[0]},challenge:url.searchParams.get('code_challenge')};
}
test('blocks cross-origin starts, wrong state and cancelled approvals',async()=>{
  assert.equal(api('connect','','https://other.example').statusCode,403);
  const req=start(),res=response();
  await callback({...req,url:req.url+'x'},res);
  assert.equal(res.headers.Location,'/?error=expired');
  await callback({...req,url:req.url+'&error=access_denied'},res);
  assert.equal(res.headers.Location,'/?error=cancel');
});
test('mock OAuth flow returns a compact report, never passes the access token to the browser',async t=>{
  const req=start(),res=response();
  const calls=[];
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    calls.push(url);
    if(url.endsWith('/oauth2/token')) {
      assert.equal(createHash('sha256').update(init.body.get('code_verifier')).digest('base64url'),req.challenge);
      assert.equal(init.body.get('redirect_uri'),cfg.callback);
      return Response.json({access_token:'example-access-token'});
    }
    assert.equal(init.headers.Authorization,'Bearer example-access-token');
    if(url.endsWith('/users/me')) return Response.json({data:me});
    assert.match(url,/users\/1\/mentions/);
    assert.equal(new URL(url).searchParams.get('max_results'),'100');
    return Response.json(feed([post(1,2,1,{text:'private contents'})]));
  });
  await callback(req,res);
  assert.equal(res.headers.Location,'/?results=1');
  assert.equal(calls.length,3);
  const resultCookie=res.headers['Set-Cookie'][1];
  assert.ok(resultCookie.length<4096);
  const report=api('report',resultCookie.split(';')[0]);
  assert.equal(JSON.parse(report.body)[30].top[0].handle,'alice');
  assert.doesNotMatch(report.body,/example-access-token|private contents/);
  assert.match(report.headers['Set-Cookie'],/Max-Age=0/);
  assert.equal(api('report').statusCode,401);
});
test('maps upstream limits or credit errors to actionable messages',async t=>{
  let status=429;
  t.mock.method(globalThis,'fetch',async()=>new Response(null,{status}));
  const res=response();
  await callback(start(),res);
  assert.equal(res.headers.Location,'/?error=limit');
  status=402;
  await callback(start(),res);
  assert.equal(res.headers.Location,'/?error=credits');
});

test('handles pasted whitespace and reports only fixed configuration messages',()=>{
  assert.deepEqual(config({...env,SESSION_SECRET:' '+env.SESSION_SECRET+'\n'}),cfg);
  const old=process.env.SESSION_SECRET;
  try {
    process.env.SESSION_SECRET='invalid-private-value';
    const res=api('connect');
    assert.equal(res.statusCode,503);
    assert.match(res.body,/SESSION_SECRET/);
    assert.doesNotMatch(res.body,/invalid-private-value/);
  } finally {process.env.SESSION_SECRET=old;}
});
