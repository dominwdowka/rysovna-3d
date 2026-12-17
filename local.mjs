import {createServer} from 'node:http';
import fs from 'node:fs/promises';
import {spawn} from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {checkPlan} from './src/geometry.js';
const root=fileURLToPath(new URL('.',import.meta.url));
const file=async p=>fs.readFile(path.join(root,p),'utf8');
const cli=process.env.RYSOVNA_CODEX||'codex';
const test=process.argv.includes('--preview');
const types=['box','prismX','prismY','prismZ','cylinderX','cylinderY','cylinderZ'];
const object=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
const schema=object({name:{type:'string'},note:{type:'string'},ops:{type:'array',items:object({type:{type:'string',enum:types},cut:{type:'boolean'},args:{type:'array',items:{type:'number'}}})}});
let origin,working=false;
function execute(dir,question,signal){
  const args=['exec','--ephemeral','--ignore-user-config','-c','features.shell_tool=false','-c','web_search="disabled"','--sandbox','read-only','--skip-git-repo-check','--output-schema','plan.json','--output-last-message','answer.json','-i','drawing.png','-'];
  return new Promise((ok,fail)=>{
    const p=spawn(cli,args,{cwd:dir,shell:false,windowsHide:true,stdio:['pipe','ignore','ignore'],signal,timeout:240000});
    p.on('error',()=>fail(Error('Codex se nespustil. Ověř instalaci a přihlášení.')));
    p.stdin.on('error',()=>{});p.stdin.end(question);
    p.on('close',code=>code===0?ok():fail(Error('Codex převod nedokončil. Zkontroluj přihlášení, limit a připojení.')))
  })
}
async function convert(bytes,signal){
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'rysovna-'));
  try{
    await fs.writeFile(path.join(dir,'drawing.png'),bytes);
    await fs.writeFile(path.join(dir,'plan.json'),JSON.stringify(schema));
    await execute(dir,await file('src/prompt.txt'),signal);
    const plan=JSON.parse(await fs.readFile(path.join(dir,'answer.json'),'utf8'));
    if(!plan.ops?.length)throw Error(String(plan.note||'Díl se nepodařilo rozpoznat.').slice(0,250));
    return checkPlan(plan)
  }finally{await fs.rm(dir,{recursive:true,force:true,maxRetries:3})}
}
const server=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Frame-Options','DENY');res.setHeader('X-Content-Type-Options','nosniff');
  const json=(status,obj)=>{if(!res.destroyed){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(obj))}};
  if(req.headers.host!==origin.slice(7))return json(403,{});
  if(req.method==='GET'&&req.url==='/status')return json(200,{codex:!test});
  if(req.method==='GET'&&['/','/index.html'].includes(req.url)){
    try{
      const data=await file('dist/index.html');
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'"});
      res.end(data)
    }catch{json(500,{error:'Chybí dist/index.html'})}
    return
  }
  if(test||req.method!=='POST'||req.url!=='/model')return json(404,{});
  if(req.headers.origin!==origin||req.headers['x-rysovna']!=='model'||req.headers['content-type']!=='image/png')return json(403,{});
  if(working)return json(429,{error:'Jeden výkres se už zpracovává.'});
  working=true;
  const controller=new AbortController();
  res.on('close',()=>{if(!res.writableEnded)controller.abort()});
  try{
    let bytes=0;const chunks=[];
    for await(const b of req){bytes+=b.length;if(bytes>12000000)return json(413,{error:'Obrázek je příliš velký.'});chunks.push(b)}
    const png=Buffer.concat(chunks);
    if(bytes<40||png.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||png.readUInt32BE(16)>1600||png.readUInt32BE(20)>1600)return json(400,{error:'Očekávám zmenšený PNG obrázek.'});
    const result=await convert(png,controller.signal);
    json(200,result)
  }catch(e){json(422,{error:e.name==='SyntaxError'?'Codex nevrátil platný návrh.':e.message.slice(0,300)})}
  finally{working=false}
});
server.listen(0,'127.0.0.1',()=>{
  origin='http://127.0.0.1:'+server.address().port;
  console.log('Rýsovna 3D  '+origin+'/');
  if(!test&&process.platform==='win32'&&process.argv.includes('--open')){
    console.log('Pro ukončení zavři tohle okno.');
    spawn('explorer.exe',[origin+'/'],{detached:true,windowsHide:true,stdio:'ignore'}).unref()
  }
});
