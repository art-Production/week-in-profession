import {insights} from './insights.mjs'
import {randomUUID,createHash} from 'node:crypto'
import {scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
const derive=promisify(scrypt)
import {assess} from '../web/src/course.ts'
import {validSurvey} from '../web/src/content.ts'
import {ready} from '../web/src/engine.ts'
const digest=x=>createHash('sha256').update(x).digest('hex')
const initial=()=>({engineering:[],courses:{},saved:[]})
export function accounts(db,dev){
 db.exec(`CREATE TABLE IF NOT EXISTS credentials(id TEXT PRIMARY KEY,login TEXT UNIQUE,profile TEXT,secret BLOB);
 CREATE TABLE IF NOT EXISTS attempts_at(ip TEXT,at INTEGER);
 CREATE TABLE IF NOT EXISTS bindings(sid TEXT PRIMARY KEY,uid TEXT);
 CREATE TABLE IF NOT EXISTS vault(uid TEXT PRIMARY KEY,rev INTEGER,data TEXT);
 CREATE TABLE IF NOT EXISTS awards(uid TEXT,ticket TEXT,serial TEXT,issued INTEGER,person TEXT,role TEXT,PRIMARY KEY(uid,ticket));`)
 const metrics=insights(db)
 const get=(sql,...args)=>db.prepare(sql).get(...args)
 const run=(sql,...args)=>db.prepare(sql).run(...args)
 const identity=sid=>get('select uid from bindings where sid=?',sid)?.uid||sid
 const snapshot=uid=>{
 const row=get('select * from vault where uid=?',uid),user=get('select * from credentials where id=?',uid)
 return {uid,profile:user?{...JSON.parse(user.profile),login:user.login}:null,rev:row?.rev||0,data:row?JSON.parse(row.data):initial(),awards:db.prepare('select ticket,serial,issued,person,role from awards where uid=?').all(uid)}
 }
 function certify(uid,d){
 const issue=(id,name,role)=>run('insert or ignore into awards values(?,?,?,?,?,?)',uid,id,randomUUID(),Date.now(),String(name).slice(0,32),role)
 for(const a of d.engineering){
 const done=a.lab?.done
 if(typeof a.id==='string'&&Array.isArray(done)&&done.length===6&&done.every((w,i)=>w.checked&&!w.skipped&&!ready(i,w)))issue(a.id,a.name,'Инженер АСУ ТП')
 }
 for(const [id,t] of Object.entries(d.courses)){
 if(id==='demo-analysis'||t.state.i!==6)continue
 const row=get('select data from releases join tickets using(id,v) where token=?',id)
 if(!row)continue
 const c=JSON.parse(row.data)
 if(c.steps.length===6&&c.steps.every((s,i)=>{
 if(c.settings?.minutes||c.settings?.attempts){
 const result=JSON.parse(get('select reply from stage_runs where ticket=? and step=?',id,i)?.reply||'null')
 if(!result?.ok||result.accepted.value!==t.state.answers[i]?.value)return false
 }
 try{return assess(s,t.state.answers[i],true).ok}catch{return false}
 }))issue(id,t.state.name,c.name)
 }
 }
 return {identity,async handle(req,res,sid,send,fail){
 const parts=[];let size=0
 for await(const part of req){if((size+=part.length)>3000000)return fail('Слишком много данных',413);parts.push(part)}
 const b=JSON.parse(Buffer.concat(parts)),uid=sid?identity(sid):null,now=Date.now()
 if(req.url==='/view')return metrics.action(null,{op:'view',token:b.token},send,fail)
 if(b.op==='load')return send(snapshot(uid))
 if(b.uid!==uid)return fail('Сессия изменилась. Обнови страницу.',409)
 if(['preview','share','revoke','next'].includes(b.op))return metrics.action(uid,b,send,fail)
 if(b.op==='save'){
 const d=b.data
 if(d.survey!==undefined&&!validSurvey(d.survey))return fail('Проверь ответы теста',400)
 if(!Number.isSafeInteger(b.rev)||!Array.isArray(d.engineering)||!Array.isArray(d.saved)||!d.courses||typeof d.courses!=='object')return fail('Формат данных',400)
 if(snapshot(uid).rev!==b.rev)return fail('В другой вкладке есть изменения. Обнови страницу.',409)
 db.exec('BEGIN IMMEDIATE')
 try{
 run('insert or replace into vault values(?,?,?)',uid,b.rev+1,JSON.stringify(d))
 const tickets=new Set([...d.engineering.map(a=>a.id),...Object.keys(d.courses)])
 for(const award of snapshot(uid).awards)if(!tickets.has(award.ticket))run('delete from awards where uid=? and ticket=?',uid,award.ticket)
 certify(uid,d)
 metrics.track(uid,d,now,b.device)
 db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
 return send({rev:b.rev+1,awards:snapshot(uid).awards})
 }
 let next
 if(b.op==='login'||b.op==='register'){
 const login=String(b.login||'').trim().toLowerCase(),name=String(b.name||'').trim(),grade=Number(b.grade)
 if(!/^[a-zа-яё0-9_-]{3,30}$/.test(login)||typeof b.password!=='string'||b.password.length<8||b.password.length>128)return fail('Логин от 3 до 30 символов, пароль от 8 до 128',400)
 const ip=digest(req.socket.remoteAddress||sid)
 run('delete from attempts_at where at<?',now-600000)
 if(get('select count(*) n from attempts_at where ip=?',ip).n>=30)return fail('Слишком много попыток. Попробуй позже.',429)
 run('insert into attempts_at values(?,?)',ip,now)
 const user=get('select * from credentials where login=?',login)
 next=user?.id||randomUUID()
 const secret=await derive(b.password,next,64)
 if(!get('select id from sessions where id=?',sid))return fail('Сессия изменилась',409)
 if(b.op==='register'){
 if(!name||name.length>24||![8,9,10,11].includes(grade))return fail('Проверь имя и класс',400)
 if(!run('insert or ignore into credentials values(?,?,?,?)',next,login,JSON.stringify({name,grade}),secret).changes)return fail('Логин занят',409)
 }else if(!user||!timingSafeEqual(secret,user.secret))return fail('Неверный логин или пароль',401)
 }else if(b.op!=='logout')return fail('action',400)
 if(uid===sid){
  if(next&&b.transfer===true)metrics.move(uid,next)
  run('delete from result_links where owner=?',uid)
 }
 const raw=randomUUID(),key=digest(raw)
 run('delete from sessions where id=?',sid);run('delete from bindings where sid=?',sid)
 run('insert into sessions values(?,?)',key,now+2592000000)
 if(next){run('insert into bindings values(?,?)',key,next);if(uid===sid)run('update events set owner=? where owner=?',next,sid)}
 res.setHeader('Set-Cookie','week_session='+raw+'; HttpOnly; SameSite=Strict; Path=/api/ai; Max-Age=2592000'+(dev?'':'; Secure'))
 return send(snapshot(next||key))
 }}
}