import {randomUUID,createHash} from 'node:crypto'
import {assess,defaults} from '../web/src/course.ts'
function requireLimit(ok,message,status=400){if(!ok)throw Object.assign(Error(message),{status})}
const day=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Yekaterinburg'}).format(new Date())
const max=(x,n)=>Number.isSafeInteger(Number(x))&&Number(x)>=0?Number(x):n
export function authorBudget(db,key){
 const owner='studio-'+createHash('sha256').update(key||'local-studio').digest('hex')
 const limit=max(process.env.STUDIO_DAY_LIMIT,35),total=max(process.env.AI_DAY_LIMIT,200)
 function status(){
 const date=day()
 const used=db.prepare("select count(*) n from events where day=? and owner=? and charge!='released'").get(date,owner).n
 const all=db.prepare("select count(*) n from events where day=? and charge!='released'").get(date).n
 return {limit,used,remaining:Math.max(0,Math.min(limit-used,total-all)),date}
 }
 function reserve(n){
 const ids=[]
 db.exec('BEGIN IMMEDIATE')
 try{
 const s=status()
 requireLimit(s.remaining>=n,'Нужно запросов — '+n+', доступно — '+s.remaining+'. Лимит обновится в полночь по Екатеринбургу.',429)
 for(let i=0;i<n;i++){
 const id=randomUUID()
 db.prepare("insert into events(id,owner,day,bucket,charge,code) values(?,?,?,'generation','reserved','pending')").run(id,owner,s.date)
 ids.push(id)
 }
 db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
 return {
 async call(adapter,code,ctx){
 const id=ids.shift(),start=Date.now()
 requireLimit(id,'Резерв исчерпан',429)
 db.prepare('update events set code=? where id=?').run(code,id)
 const r=await adapter.run({key:code,ctx,id,deadline:start/1000+60})
 db.prepare('update events set charge=?,outcome=?,ms=?,tokens=?,version=? where id=?').run(r.charge||'charged',r.error||'ok',Date.now()-start,r.tokens??null,String(r.version||''),id)
 return r
 },
 close(){for(const id of ids)db.prepare('delete from events where id=?').run(id)}
 }
 }
 return {status,reserve}
}

export function stageRules(db){
 db.exec(`CREATE TABLE IF NOT EXISTS stage_runs(
 ticket TEXT,step INTEGER,started INTEGER,used INTEGER,last_id TEXT,reply TEXT,PRIMARY KEY(ticket,step))`)
 return function run(b,c,now=Date.now()){
 const {index,ticket,op}=b,s=c.settings||defaults
 requireLimit(Number.isInteger(index)&&!!c.steps[index],'Этап не найден')
 const stage=c.steps[index]
 if(!s.minutes&&!s.attempts)return op==='begin'?{used:0,remainingMs:null}:assess(stage,b.answer)
 if(op==='begin')db.prepare('insert or ignore into stage_runs values(?,?,?,0,null,null)').run(ticket,index,now)
 const row=db.prepare('select * from stage_runs where ticket=? and step=?').get(ticket,index)
 requireLimit(row,'Открой задание перед проверкой',409)
 const remainingMs=s.minutes?Math.max(0,row.started+s.minutes*60000-now):null
 const reply=JSON.parse(row.reply||'null')
 if(reply?.ok||reply?.closed||op==='answer'&&row.last_id&&b.request===row.last_id)return {...reply,remainingMs}
 if(s.mode==='challenge'&&remainingMs===0){
 const out={ok:false,closed:'time',why:stage.why,effect:'Время вышло',used:row.used,remainingMs}
 db.prepare('update stage_runs set reply=? where ticket=? and step=?').run(JSON.stringify(out),ticket,index)
 return out
 }
 if(op==='begin')return {remainingMs,used:row.used}
 requireLimit(typeof b.request==='string'&&/^[a-f0-9-]{36}$/.test(b.request),'Не удалось определить проверку')
 requireLimit(b.expected===row.used,'Попытка изменилась в другой вкладке. Обнови страницу.',409)
 const result=assess(stage,b.answer),used=row.used+1
 const closed=!result.ok&&s.attempts>0&&used>=s.attempts
 const out={...result,remainingMs,used,...(result.ok?{accepted:{value:b.answer.value,note:''}}:{}),...(closed?{closed:'attempts',why:stage.why}:{})}
 db.prepare('update stage_runs set used=?,last_id=?,reply=? where ticket=? and step=?').run(used,b.request,JSON.stringify(out),ticket,index)
 return out
 }
}