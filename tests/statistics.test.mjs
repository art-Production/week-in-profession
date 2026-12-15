import {DatabaseSync} from 'node:sqlite'
import test from 'node:test'
import assert from 'node:assert/strict'
import {insights,statistics} from '../apps/ai/insights.mjs'
import {reference,empty} from '../apps/web/src/engine.ts'
import {rank,validSurvey} from '../apps/web/src/content.ts'
function setup(t){
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 db.exec('create table vault(uid text,data text)')
 return {db,metrics:insights(db)}
}
const start=Date.parse('2026-12-01T19:00:00Z')
const work={...empty(),checked:true,values:{...reference(0),question:'Время замера?'}}
const sample=done=>({engineering:[{id:'sample',name:'секрет',lab:{done}}],courses:{}})
test('Дата по Екатеринбургу, 14 суток, повторное сохранение и перенос гостя',t=>{
 const {db,metrics}=setup(t)
 const data=sample([work])
 for(let i=0;i<2;i++)metrics.track('guest',data,start,'phone')
 metrics.move('guest','user')
 assert.equal(statistics(db,{to:'2026-12-01'}).groups.length,0)
 assert.equal(statistics(db,{device:'desktop'}).groups.length,0)
 const day14=start+14*86400000
 metrics.track('user',sample([work,{skipped:true}]),day14,'desktop')
 const [g]=statistics(db,{from:'2026-12-02',to:'2026-12-02',device:'phone'},day14).groups
 assert.equal(g.started,1)
 assert.equal(g.worked,1)
 assert.equal(g.mature,1)
 assert.equal(g.steps[1].skipped,0)
 assert.equal(statistics(db,{live:true}).groups[0].steps[1].skipped,1)
 assert.doesNotMatch(JSON.stringify(g),/секрет|guest|user|Время замера/)
 assert.throws(()=>statistics(db,{from:'2026-02-31'}))
})
test('Исправление считается один раз, недатированные попытки видны отдельно',t=>{
 const {db,metrics}=setup(t)
 const wrong={...work.values,f0:'ошибка'}
 metrics.track('a',sample([{...work,versions:[wrong,wrong]}]),null)
 assert.equal(statistics(db,{}).undated,1)
 assert.equal(statistics(db,{}).groups.length,0)
 const x=statistics(db,{live:true}).groups[0].steps[0]
 assert.equal(x.failed,1)
 assert.equal(x.fixed,1)
})
test('Подборка объясняет все содержательные ответы и отделяет черновик',()=>{
 for(let n=0;n<64;n++){
 const a=[n%4,(n>>2)%4,n>>4]
 const rows=rank(a)
 assert.ok(validSurvey({version:1,draft:a.slice(0,2),last:a}))
 assert.equal(rows.reduce((sum,r)=>sum+r.reasons.length,0),a.filter(i=>i<3).length)
 assert.equal(rows.length,n===63?3:new Set(a.filter(i=>i<3)).size)
 }
 assert.equal(validSurvey({version:1,last:[0,1,4]}),false)
})