import {config,cookie,readCookie,noCache} from '../lib/session.js';
import {rank,validHandle} from '../lib/ranking.js';

async function request(path,init,signal) {
  const response = await fetch('https://api.x.com/2/'+path, {...init,signal,redirect:'error'});
  if (!response.ok) {
    const kind = {402:'credits',403:'access',429:'limit',401:'auth'}[response.status];
    throw new Error(kind || 'service');
  }
  return response.json();
}

export default async function callback(req,res) {
  noCache(res);
  const cfg = config();
  const redirect = query => {
    res.statusCode = 303;
    res.setHeader('Location','/?'+query);
    res.end();
  };
  if (!cfg) return redirect('error=setup');
  if (req.method !== 'GET') return redirect('error=request');
  const params = new URL(req.url,cfg.origin).searchParams;
  const flow = readCookie(req,cfg,'flow');
  if (!flow || !params.get('state') || params.get('state')!==flow.state) return redirect('error=expired');
  const clear = cookie(cfg,'flow',null);
  res.setHeader('Set-Cookie',[clear,cookie(cfg,'result',null)]);
  if (params.has('error') || !params.get('code')) return redirect('error=cancel');
  try {
    const signal = AbortSignal.timeout(23000);
    const basic = Buffer.from(cfg.id+':'+cfg.secret).toString('base64');
    const token = await request('oauth2/token', {
      method:'POST',headers:{Authorization:'Basic '+basic,'Content-Type':'application/x-www-form-urlencoded'},
      body:new URLSearchParams({code:params.get('code'),grant_type:'authorization_code',
        redirect_uri:cfg.callback,code_verifier:flow.verifier})
    },signal);
    if (!token.access_token) throw new Error('auth');
    const init = {headers:{Authorization:'Bearer '+token.access_token}};
    const {data:me} = await request('users/me',init,signal);
    if (!validHandle(me?.username) || !/^\d+$/.test(me?.id)) throw new Error('service');
    const now = Date.now();
    const paramsX = new URLSearchParams({
      'tweet.fields':'author_id,created_at,in_reply_to_user_id,referenced_tweets',
      expansions:'author_id','user.fields':'username,protected',max_results:'100',
      start_time:new Date(now-30*86400000).toISOString().split('.')[0]+'Z'
    });
    const feed = await request('users/'+me.id+'/mentions?'+paramsX,init,signal);
    if (!Array.isArray(feed.data) && (feed.errors?.length || feed.meta?.result_count!==0)) throw new Error('service');
    const report = rank(me, feed, now);
    res.setHeader('Set-Cookie',[clear,cookie(cfg,'result',report,90)]);
    return redirect('results=1');
  } catch (e) {
    const known = ['credits','access','limit','auth'];
    return redirect('error='+(known.includes(e.message)?e.message:'service'));
  }
}
