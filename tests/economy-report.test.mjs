import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import course from '../apps/ai/economist-course.json' with {type:'json'}
import {advice,completeReflection,economyCourse} from '../apps/web/src/economy.ts'
import {economyContext,consistentFeedback} from '../apps/ai/economy-context.mjs'
const rows=course.steps.map(()=>({own:true}))
test('Экономист разделяет интерес и сложность, учитывает ответы за день',()=>{
 assert.ok(economyCourse(course))
 assert.equal(completeReflection([1,4,0,1]),false)
 const a=advice(rows,[1,4,3,1])
 assert.equal(a.next[2],'#roles/analysis')
 assert.equal(a.focus,2)
 assert.equal(advice(rows,[2,6,7,2]).next[2],'#roles/control')
 assert.equal(advice(rows,[3,7,7,3]).next[2],'#roles')
 assert.equal(advice([{own:true,interest:'Да'},...rows.slice(1)]).next[2],'#roles/analysis')
 assert.equal(advice(rows).next[2],'#roles')
 assert.equal(advice(rows.map((s,i)=>({...s,own:i!==4}))).focus,4)
})
test('Контекст строится по версии и работам владельца, без его заметок и переписки',t=>{
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 db.exec("create table vault(uid,data);create table releases(id,v,data);create table tickets(token,id,v);insert into tickets values('test',1,1)")
 db.prepare('insert into releases values(1,1,?)').run(JSON.stringify(course))
 const state={name:'секрет',interest:'секрет',reflection:[1,4,3,1],stories:[{chat:['секрет']}],pulses:[{done:true,answers:['В бутылках']}],i:6,reviews:rows,answers:course.steps.map(s=>({value:JSON.stringify(s.cells.map(c=>c.key)),note:'секрет'}))}
 const save=()=>db.prepare('insert or replace into vault(rowid,uid,data) values(1,?,?)').run('owner',JSON.stringify({courses:{test:{state}}}))
 save()
 const run=(kind,step=0,owner='owner')=>economyContext(db,owner,{kind,step,attempt:'test'})
 assert.throws(()=>run('summary',0,'other'))
 for(const [kind,key] of Object.entries({summary:'R07',review:'R07',quiz:'R05',study:'R10',recommend:'R09'})){
 const result=run(kind)
 assert.equal(result[0],key)
 assert.doesNotMatch(JSON.stringify(result),/секрет/)
 }
 const [key,ctx]=run('quiz')
 assert.match(ctx.facts.quiz,/В бутылках/)
 assert.match(ctx.facts.quiz,/В коробках/)
 assert.equal(consistentFeedback(key,ctx,'Ты правильно понял ответ.'),false)
 assert.equal(consistentFeedback(key,ctx,'В заявке указаны коробки, а не бутылки.'),true)
 state.i=2
 state.answers[2].value=JSON.stringify(['4800','11','7200','12'])
 save()
 assert.equal(run('review',2)[0],'R01')
 assert.throws(()=>run('review',3))
 assert.throws(()=>run('summary'))
})