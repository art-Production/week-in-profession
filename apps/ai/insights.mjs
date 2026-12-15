import {randomBytes,createHash} from 'node:crypto'
import {completeReflection} from '../web/src/economy.ts'
import {checks,ready} from '../web/src/engine.ts'
import {content} from '../web/src/engineering.ts'
import {assess} from '../web/src/course.ts'
import demo from './analyst-demo.json' with {type:'json'}
const day=86400000
const digest=x=>createHash('sha256').update(x).digest('hex')
const devices=['phone','tablet','desktop']
const windowMs=14*day
const safeCheck=(fn,fallback=false)=>{try{return fn()}catch{return fallback}}
export function insights(db){
 db.exec(`CREATE TABLE IF NOT EXISTS progress_metrics(
 owner TEXT,ticket TEXT,started INTEGER,device TEXT,summary TEXT,fortnight TEXT,PRIMARY KEY(owner,ticket));
 CREATE TABLE IF NOT EXISTS result_links(
 owner TEXT,ticket TEXT,digest TEXT UNIQUE,expires INTEGER,body TEXT,PRIMARY KEY(owner,ticket));`)
 const get=(sql,...args)=>db.prepare(sql).get(...args)
 const run=(sql,...args)=>db.prepare(sql).run(...args)
 function describe(d){
 const rows=new Map()
 for(const a of d.engineering){
 if(typeof a.id!=='string')continue
 const lab=a.lab||{},done=lab.done||[]
 const steps=content.map((s,i)=>{
 const w=done[i]||(i===done.length?lab.current:null)
 const finished=!!done[i],skipped=!!w?.skipped
 const bad=v=>safeCheck(()=>checks(i,{...w,values:v},lab).some(c=>!c.ok),true)
 const checked=!!w?.checked&&!skipped
 const error=checked&&bad(w.values)
 const prior=Array.isArray(w?.versions)&&w.versions.some(bad)
 return {title:s.title,reached:i<=done.length,finished,skipped,failed:prior||error,fixed:prior&&checked&&!error,own:finished&&checked&&safeCheck(()=>!ready(i,w))}
 })
 rows.set(a.id,{release:'control',name:'Инженер АСУ ТП',version:1,steps,reflection:!!a.final||done.some(w=>!!w?.reflection)})
 }
 for(const [ticket,t] of Object.entries(d.courses)){
 const sample=ticket==='demo-analysis'
 const row=sample?demo:get('select releases.* from releases join tickets using(id,v) where token=?',ticket)
 if(!row)continue
 const c=sample?demo.data:JSON.parse(row.data),p=t.state
 const steps=c.steps.map((s,i)=>{
 const entered=!!p.reviews?.[i]||i<p.i
 const limited=c.settings?.minutes||c.settings?.attempts
 const verdict=limited?JSON.parse(get('select reply from stage_runs where ticket=? and step=?',ticket,i)?.reply||'null'):null
 const correct=entered&&(!limited||verdict?.ok&&verdict.accepted.value===p.answers[i]?.value)&&safeCheck(()=>assess(s,p.answers[i],true).ok)
 const skipped=!!verdict?.closed
 const prior=!!p.retries?.includes(i)||verdict?.used>1
 return {title:s.title,reached:i<=p.i,finished:i<p.i&&!!(correct||skipped),skipped:i<p.i&&skipped,failed:prior||entered&&!correct&&verdict?.closed!=='time',fixed:!!(prior&&correct),own:i<p.i&&!!correct}
 })
 rows.set(ticket,{release:row.id,name:c.name,version:sample?demo.version:row.v,steps,reflection:completeReflection(p.reflection)||!!p.interest?.trim()||!!p.pulses?.some(x=>x?.interest),demo:sample})
 }
 return rows
 }
 function track(uid,d,now,device){
 const rows=describe(d)
 for(const x of db.prepare('select ticket from progress_metrics where owner=?').all(uid)){
 if(!rows.has(x.ticket)){
 run('delete from progress_metrics where owner=? and ticket=?',uid,x.ticket)
 run('delete from result_links where owner=? and ticket=?',uid,x.ticket)
 }
 }
 for(const [ticket,r] of rows){
 const old=get('select summary from progress_metrics where owner=? and ticket=?',uid,ticket)
 const prev=old&&JSON.parse(old.summary)
 r.next=prev?.next||false
 r.steps.forEach((s,i)=>{if(prev?.steps[i]?.failed)s.failed=true})
 const json=JSON.stringify(r)
 if(old?.summary===json)continue
 run(`insert into progress_metrics values(?,?,?,?,?,?)
 on conflict(owner,ticket) do update set summary=excluded.summary,
 fortnight=case when started is null or started+?>? then excluded.summary else fortnight end`,
 uid,ticket,now,devices.includes(device)?device:'unknown',json,json,windowMs,now)
 }
 }
 if(!get("select 1 from sqlite_master where name='metrics_initialized'")){
 db.exec('BEGIN IMMEDIATE')
 try{
 for(const v of db.prepare('select * from vault').all())track(v.uid,JSON.parse(v.data),null,'unknown')
 db.exec('create table metrics_initialized(v integer);COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
 }
 function move(from,to){
 run('update or ignore progress_metrics set owner=? where owner=?',to,from)
 run('delete from progress_metrics where owner=?',from)
 run('delete from result_links where owner=?',from)
 }
 function action(uid,b,send,fail){
 const now=Date.now()
 run('delete from result_links where expires<=?',now)
 if(b.op==='view'){
 if(typeof b.token!=='string'||!/^[-_a-zA-Z0-9]{43}$/.test(b.token))return fail('Ссылка недоступна',404)
 const row=get('select body,expires from result_links where digest=?',digest(b.token))
 return row?send({result:JSON.parse(row.body),expires:row.expires}):fail('Ссылка недоступна',404)
 }
 const args=[uid,b.ticket]
 if(b.op==='revoke'){run('delete from result_links where owner=? and ticket=?',...args);return send({ok:true})}
 const row=get('select * from progress_metrics where owner=? and ticket=?',...args)
 if(!row)return fail('Сначала сохрани пробу в профиле',404)
 const r=JSON.parse(row.summary)
 if(!r.steps.every(s=>s.finished))return fail('Сначала заверши пробу',409)
 if(b.op==='next'){
 r.next=true
 run('update progress_metrics set summary=?,fortnight=case when started is null or started+?>? then ? else fortnight end where owner=? and ticket=?',JSON.stringify(r),windowMs,now,JSON.stringify(r),...args)
 return send({ok:true})
 }
 const result={name:r.name,version:r.version,demo:!!r.demo,works:r.steps.filter(x=>x.own).map(x=>x.title),total:r.steps.length}
 if(b.op==='preview')return send({result,expires:get('select expires from result_links where owner=? and ticket=?',...args)?.expires||0})
 if(!result.works.length)return fail('В этой пробе нет самостоятельных работ',409)
 const token=randomBytes(32).toString('base64url'),expires=now+7*day
 run('insert or replace into result_links values(?,?,?,?,?)',...args,digest(token),expires,JSON.stringify(result))
 return send({token,expires,result})
 }
 return {track,move,action}
}

export function statistics(db,b,now=Date.now(),owner=null){
 const date=v=>{
 if(!v)return null
 const ms=Date.parse(v+'T00:00:00+05:00')
 if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(ms)||new Date(ms+18000000).toISOString().slice(0,10)!==v)throw Error('date')
 return ms
 }
 const from=date(b.from),to=date(b.to)
 if(from!==null&&to!==null&&from>to)throw Error('range')
 const groups=new Map()
 let undated=0
 for(const x of db.prepare('select started,device,fortnight,summary from progress_metrics where ? is null or owner=?').iterate(owner,owner)){
 const r=JSON.parse(b.live?x.summary:x.fortnight)
 if(b.device&&x.device!==b.device||b.release&&r.release!==b.release)continue
 if(x.started===null){undated++;if(b.from||b.to||!b.live)continue}
 if(from!==null&&x.started<from||to!==null&&x.started>=to+day)continue
 const id=r.release+'@'+r.version
 if(!groups.has(id))groups.set(id,{id,name:r.name,version:r.version,demo:!!r.demo,started:0,completed:0,worked:0,reflected:0,next:0,meaningful:0,mature:0,steps:r.steps.map(s=>({title:s.title,reached:0,finished:0,skipped:0,failed:0,fixed:0,own:0}))})
 const g=groups.get(id),worked=r.steps.some(s=>s.own)
 g.started++
 if(r.steps.every(s=>s.finished))g.completed++
 if(worked)g.worked++
 if(r.reflection)g.reflected++
 if(r.next)g.next++
 if(r.next&&worked&&r.reflection)g.meaningful++
 if(x.started!==null&&x.started+windowMs<=now)g.mature++
 r.steps.forEach((s,i)=>{for(const k of ['reached','finished','skipped','failed','fixed','own'])if(s[k])g.steps[i][k]++})
 }
 return {groups:[...groups.values()],undated}
}