import {randomBytes,createHash} from 'node:crypto';
import {cookie,readCookie,checkConfig,noCache} from '../lib/session.js';

export default function peek(req,res) {
  noCache(res);
  res.setHeader('Content-Type','application/json; charset=utf-8');
  function send(code,obj) {res.statusCode = code; res.end(JSON.stringify(obj));}
  if (req.method !== 'POST') return send(405,{error:'method'});
  const {cfg,issues} = checkConfig();
  if (!cfg) return send(503,{error:'setup',issues});
  if (req.headers.origin !== cfg.origin) return send(403,{error:'domain'});
  const op = req.headers['x-peekly'];
  if (op === 'report') {
    const data = readCookie(req,cfg,'result');
    res.setHeader('Set-Cookie',cookie(cfg,'result',null));
    return data ? send(200,data) : send(401,{error:'expired'});
  }
  if (op !== 'connect') return send(400,{error:'request'});
  const verifier = randomBytes(48).toString('base64url');
  const state = randomBytes(32).toString('base64url');
  const params = new URLSearchParams({
    response_type:'code',client_id:cfg.id,redirect_uri:cfg.callback,
    scope:'tweet.read users.read', state,
    code_challenge:createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method:'S256'
  });
  res.setHeader('Set-Cookie',[cookie(cfg,'flow',{state,verifier},600),cookie(cfg,'result',null)]);
  send(200,{url:'https://x.com/i/oauth2/authorize?'+params});
}
