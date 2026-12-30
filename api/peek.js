import {lookup} from '../lib/draw.js';
export default async function peek(req,res){
  res.setHeader('Content-Type','application/json; charset=utf-8');
  const send=(status,data)=>{res.statusCode=status;res.end(JSON.stringify(data));};
  if(req.method!=='GET')return send(405,{error:'method'});
  const input=new URL(req.url,'https://peekly.local').searchParams.get('q')?.trim();
  if(!input||input.length>250)return send(400,{error:'input'});
  try{
    const report=await lookup(input);
    res.setHeader('Cache-Control','public, max-age=60, s-maxage=600');
    send(200,report);
  }catch(e){
    const code={input:400,missing:404,limit:429}[e.message];
    send(code||503,{error:code?e.message:'service',stage:(e.message.startsWith('replies-')?'replies':'timeline'),reason:e.message.match(/http[0-9]{3}/ )?.[0]||e.name});
  }
}
