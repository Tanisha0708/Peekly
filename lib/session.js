import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';

export function config(env = process.env) {
  const {APP_URL, X_CLIENT_ID:id, X_CLIENT_SECRET:secret, SESSION_SECRET:key} = env;
  if (!id || !secret || !/^[a-f\d]{64}$/i.test(key || '')) return null;
  try {
    const url = new URL(APP_URL);
    const secure = url.protocol === 'https:';
    if (!secure && !(url.protocol==='http:' && ['localhost','127.0.0.1'].includes(url.hostname))) return null;
    return {id,secret,secure,origin:url.origin,callback:url.origin+'/api/callback',key:Buffer.from(key,'hex')};
  } catch { return null; }
}

export function cookie(cfg, name, data, ttl=0) {
  let value = '';
  if (data) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', cfg.key, iv);
    cipher.setAAD(Buffer.from(name));
    const json = JSON.stringify({data, exp:Date.now()+ttl*1000});
    value = Buffer.concat([iv,cipher.update(json),cipher.final(),cipher.getAuthTag()]).toString('base64url');
  }
  return 'peekly_'+name+'='+value+'; HttpOnly; Path=/api; SameSite=Lax; Max-Age='+ttl+(cfg.secure?'; Secure':'');
}

export function readCookie(req,cfg,name) {
  const prefix = 'peekly_'+name+'=';
  const raw = (req.headers.cookie||'').split(/;\s*/).find(v=>v.startsWith(prefix));
  if (!raw) return null;
  try {
    const buf = Buffer.from(raw.slice(prefix.length),'base64url');
    const cipher = createDecipheriv('aes-256-gcm',cfg.key,buf.subarray(0,12));
    cipher.setAAD(Buffer.from(name));
    cipher.setAuthTag(buf.subarray(-16));
    const parsed = JSON.parse(Buffer.concat([cipher.update(buf.subarray(12,-16)),cipher.final()]).toString());
    return parsed.exp > Date.now() ? parsed.data : null;
  } catch { return null; }
}
export function noCache(res) {
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Content-Type-Options','nosniff');
}
