// Local development or a standalone Node 24 host. Vercel uses api/ directly.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
import peek from './api/peek.js';
import callback from './api/callback.js';
const deployment = JSON.parse(await readFile(new URL('vercel.json',import.meta.url)));
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.ttf':'font/ttf','.txt':'text/plain'};

createServer(async(req,res)=>{
  for (const {key,value} of deployment.headers[0].headers) res.setHeader(key,value);
  try {
    const path = new URL(req.url,'http://localhost').pathname;
    if (path==='/api/peek') return await peek(req,res);
    if (path==='/api/callback') return await callback(req,res);
    const file = path==='/' ? '/index.html' : path;
    const type = types[extname(file)];
    if (!type || !/^\/(fonts\/)?[\w-]+\.\w+$/.test(file)) throw Error();
    const bytes = await readFile(new URL('./public'+file,import.meta.url));
    res.setHeader('Content-Type',type);
    res.end(bytes);
  } catch {
    res.statusCode = 404;
    res.end('Not found');
  }
}).listen(Number(process.env.PORT)||3000,'0.0.0.0',()=>console.log('Peekly listening on port '+(process.env.PORT||3000)));
