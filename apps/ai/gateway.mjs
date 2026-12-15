import {consistentFeedback,economyContext} from './economy-context.mjs'
import {accounts} from './accounts.mjs'
import demo from './analyst-demo.json' with {type:'json'}
import {studio} from './studio.mjs'
import {bootstrap} from './bootstrap.mjs'
import {randomUUID,createHash} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {existsSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {fileURLToPath} from 'node:url'
import {context,safe} from './context.mjs'
const folder=fileURLToPath(new URL('.',import.meta.url))
function worker(){
 let child
 const pending=new Map()
 function run(job){
  if(!child){
   const proc=spawn(process.env.PYTHON||'python',['-u','-X','utf8','provider.py'],{cwd:folder,windowsHide:true,stdio:['pipe','pipe','ignore']})
   child=proc
   proc.stdin.on('error',()=>{})
   const reset=()=>{if(child!==proc)return;child=null;for(const cb of pending.values())cb({error:'worker',charge:'reserved'})}
   proc.on('error',reset).on('exit',reset)
   createInterface({input:proc.stdout}).on('line',line=>{
    try{const x=JSON.parse(line);pending.get(x.id)?.(x)}catch{}
   })
  }
  return new Promise(resolve=>{
   const timer=setTimeout(()=>{pending.delete(job.id);resolve({error:'timeout',charge:'reserved'})},Math.max(1,job.deadline*1000-Date.now()))
   pending.set(job.id,x=>{clearTimeout(timer);pending.delete(job.id);resolve(x)})
   child.stdin.write(JSON.stringify(job)+'\n')
  })
 }
 return {run,stop:()=>child?.kill()}
}
const hash=x=>createHash('sha256').update(x).digest('hex')
export function gateway({dev=false,initializeCatalog=false,file=folder+'usage.sqlite',adapter=worker(),enabled=!!process.env.GIGACHAT_CREDENTIALS?.trim()}={}){
 const db=new DatabaseSync(file)
 db.exec(`PRAGMA busy_timeout=2000;
 CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, expires INTEGER);
 CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY,owner TEXT,day TEXT,bucket TEXT,charge TEXT,code TEXT,outcome TEXT,ms INTEGER,tokens INTEGER,version TEXT);`)
 const editor=studio(db,adapter,enabled,dev)
 if(initializeCatalog)bootstrap(db)
 const auth=accounts(db,dev)
 const histories=new Map()
 const day=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Yekaterinburg'}).format(new Date())
 const used=(owner,bucket)=>db.prepare("SELECT count(*) n FROM events WHERE day=? AND owner=? AND bucket=? AND charge!='released'").get(day(),owner,bucket).n
 async function handle(req,res){
  const start=Date.now()
  const send=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
  const fail=(error,status)=>send({error},status)
  if(req.headers['x-week']!=='1'||req.headers['sec-fetch-site']==='cross-site'||(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host))return fail('origin',403)
  const sid=req.headers.cookie?.match(/(?:^|; *)week_session=([a-f0-9-]{36})/)?.[1]
  let owner=sid&&hash(sid)
  const known=owner&&db.prepare('SELECT id FROM sessions WHERE id=? AND expires>?').get(owner,start)
  if((known||req.url==='/view')&&(req.url==='/account'||req.url==='/view')&&req.method==='POST')return auth.handle(req,res,owner,send,fail)
  if(known)owner=auth.identity(owner)
  if(req.url==='/studio'){
   const expert=process.env.WEEK_EXPERT==='1'
   if(expert&&!known)return fail('Обнови страницу для входа в демоверсию',403)
   return editor(req,res,send,fail,expert?owner:null)
  }
  if(req.method==='GET'&&req.url==='/status'){
   if(!known){
    const id=randomUUID();owner=hash(id)
    db.prepare('DELETE FROM sessions WHERE expires<?').run(start)
    db.prepare('INSERT INTO sessions VALUES (?,?)').run(owner,start+86400000*30)
    res.setHeader('Set-Cookie','week_session='+id+'; HttpOnly; SameSite=Strict; Path=/api/ai; Max-Age=2592000'+(!dev||req.socket.encrypted?'; Secure':''))
   }
   return send({enabled,remaining:Math.max(0,10-used(owner,'chat'))})
  }
  if(!known||req.method!=='POST'||req.url!=='/ask'||!req.headers['content-type']?.startsWith('application/json'))return fail('session',403)
  if(!enabled)return fail('offline',503)
  const chunks=[];let len=0
  for await(const part of req){len+=part.length;if(len>32000)return fail('size',413);chunks.push(part)}
  const b=JSON.parse(Buffer.concat(chunks).toString())
  if(!b.consent||b.consent!==true||![b.id,b.attempt].every(t=>typeof t==='string'&&/^[a-f0-9-]{36}$/.test(t)))return fail('input',400)
  const bucket=b.kind==='chat'?'chat':'comment'
  const thread=owner+b.attempt+':'+b.step
  for(const [k,v] of histories)if(v.until<start)histories.delete(k)
  const history=histories.get(thread)?.lines||[]
  const [key,ctx]=b.course&&b.kind!=='chat'?economyContext(db,owner,b):context(b,history)
  if(b.course&&b.kind==='chat'){
   const c=b.attempt===demo.id?demo.data:JSON.parse(db.prepare('select data from releases join tickets using(id,v) where token=?').get(b.attempt).data)
   const s=c.steps[b.step]
   ctx.role=c.name
   if(c.settings)ctx.level=c.settings.level
   ctx.facts=key==='M04'?{analogy:'РЎСЂР°РІРЅРё РґРІРµ РїРѕС…РѕР¶РёРµ Р·Р°СЏРІРєРё РІ Р±РёР±Р»РёРѕС‚РµРєРµ.',skill:s.lesson}:{task:s.task,lesson:s.lesson,material:s.material,hint:s.hint}
  }
  db.exec('BEGIN IMMEDIATE')
  try{
   const total=db.prepare("SELECT count(*) n FROM events WHERE day=? AND charge!='released'").get(day()).n
   if(total>=Number(process.env.AI_DAY_LIMIT||200)||used(owner,bucket)>=(bucket==='chat'?10:30))return fail('limit',429)
   const ok=db.prepare("INSERT OR IGNORE INTO events(id,owner,day,bucket,charge,code) VALUES(?,?,?,?,'reserved',?)").run(b.id,owner,day(),bucket,key)
   if(!ok.changes)return fail('duplicate',409)
  }finally{db.exec('COMMIT')}
  const out=await adapter.run({key,ctx,id:b.id,deadline:start/1000+18})
  const text=out.value?.text
  const good=!out.error&&safe(text)&&consistentFeedback(key,ctx,text)&&Date.now()-start<20000
  db.prepare('UPDATE events SET charge=?,outcome=?,ms=?,tokens=?,version=? WHERE id=?').run(out.charge,good?'ok':out.error||'invalid',Date.now()-start,out.tokens??null,String(out.version||''),b.id)
  if(!good)return fail('fallback',502)
  if(bucket==='chat')histories.set(thread,{until:start+1800000,lines:[...history,'РЈС‡РµРЅРёРє: '+ctx.question,'РќР°СЃС‚Р°РІРЅРёРє: '+text].slice(-6)})
  send({text,key,remaining:10-used(owner,'chat')})
 }
 return {handle:(req,res)=>handle(req,res).catch(()=>{if(!res.headersSent)res.writeHead(400);res.end('{"error":"input"}')}),close(){adapter.stop();db.close()}}
}
export function configured(dev=false){
 if(existsSync(folder+'.env'))process.loadEnvFile(folder+'.env')
 return gateway({dev,file:process.env.WEEK_DB||folder+'usage.sqlite',initializeCatalog:true})
}
export function attach(server){
 if(server.watcher){
  const files=['provider.py','contract.py','runtime.py'].map(f=>folder+f)
  server.watcher.add(files)
  server.watcher.on('change',name=>{if(files.some(f=>f.replaceAll('\\','/')===name.replaceAll('\\','/')))void server.restart()})
 }
 const api=configured(server.config.command==='serve'&&!!server.watcher)
 server.middlewares.use('/api/ai',api.handle)
 server.httpServer?.once('close',()=>api.close())
}
