import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
import {stageRules,authorBudget} from '../apps/ai/limits.mjs'
import {defaults,validSettings} from '../apps/web/src/course.ts'
import {template} from '../apps/ai/templates.mjs'
function setup(t){
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 const check=stageRules(db)
 const c=template('economy')
 c.settings={...defaults,minutes:1,attempts:2,mode:'challenge'}
 const ticket=randomUUID()
 const begin=(now)=>check({op:'begin',ticket,index:2},c,now)
 const submit=(value,expected=0,request=randomUUID(),now=2000)=>check({op:'answer',index:2,ticket,expected,request,answer:{value,note:''}},c,now)
 return {begin,submit,c,db}
}
test('Дедлайн привязан к первому открытию и закрывает задание на границе',t=>{
 const {begin,submit,c}=setup(t)
 assert.throws(()=>submit('0'))
 assert.equal(begin(1000).remainingMs,60000)
 assert.equal(begin(60999).remainingMs,1)
 assert.equal(begin(61000).closed,'time')
 assert.equal(submit(c.steps[2].answer,0,randomUUID(),62000).closed,'time')
})
test('Тренировка допускает ответ после сигнала и сохраняет принятое решение',t=>{
 const {begin,submit,c}=setup(t)
 c.settings.mode='practice'
 begin(1000)
 assert.equal(submit(c.steps[2].answer,0,randomUUID(),64000).ok,true)
 assert.equal(begin(65000).ok,true)
})
test('Невалидный ответ и повтор доставки не тратят попытку, исчерпание необратимо',t=>{
 const {begin,submit,c}=setup(t),id=randomUUID()
 begin(1000)
 assert.throws(()=>submit(''))
 assert.equal(submit('0',0,id).used,1)
 assert.equal(submit('0',0,id).used,1)
 assert.throws(()=>submit('0',0))
 assert.equal(submit('0',1).closed,'attempts')
 assert.equal(submit(c.steps[2].answer,2).ok,false)
 assert.equal(begin(4000).used,2)
})
test('Границы настроек',()=>{
 assert.ok(validSettings(defaults))
 for(const fields of [{attempts:6},{attempts:-1},{minutes:61},{minutes:0.1},{mode:'challenge'},{level:'high'}])assert.ok(!validSettings({...defaults,...fields}))
 assert.ok(validSettings({...defaults,mode:'challenge',minutes:60,attempts:5}))
})
test('Резерв недели списывает только использованные запросы, бюджет общий по ключу',async t=>{
 const {db}=setup(t)
 db.exec('create table events(id text,owner text,day text,bucket text,charge text,code text,outcome text,ms integer,tokens integer,version text)')
 const b=authorBudget(db,'A'),before=b.status().remaining
 const batch=b.reserve(7)
 assert.equal(authorBudget(db,'A').status().remaining,before-7)
 assert.throws(()=>b.reserve(before-6),e=>e.status===429)
 await batch.call({run:async()=>({charge:'charged',tokens:10})},'G03',{})
 await batch.call({run:async()=>({charge:'released',error:'setup'})},'G05',{})
 batch.close()
 assert.equal(b.status().remaining,before-1)
 assert.equal(authorBudget(db,'B').status().used,0)
})