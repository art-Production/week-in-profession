import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {assess,issues} from '../apps/web/src/course.ts'
const course=JSON.parse(readFileSync(new URL('../apps/ai/economist-course.json',import.meta.url)))
const {steps}=course
const A=n=>1800+8*n,B=n=>12*n
test('Экономист · 6 этапов, 26 критериев и 24 вопроса',()=>{
 assert.deepEqual(issues(course),[])
 assert.equal(steps.length,6)
 assert.equal(steps.flatMap(s=>s.cells).length,26)
 assert.equal(new Set(steps.flatMap(s=>s.quiz.map(q=>q.question))).size,24)
 assert.doesNotMatch(JSON.stringify(steps.slice(0,4)),/360/)
})
test('Экономист · проверка смет и точки равенства независимым расчётом',()=>{
 const first=600,next=360,threshold=1800/(12-8)
 const expected=[[first,'Коробки','16 декабря в 12:00','Лена'],['Разово','За коробку','За коробку',1],[A(first),A(first)/first,B(first),B(first)/first],['А',B(first)-A(first),'Полные суммы при 600 коробках','Для этого объёма'],[A(next),B(next),'Б',A(next)-B(next),'Сохранить отдельно'],[threshold,A(threshold),'Б','А','Запросить другой критерий']]
 assert.equal(A(449)-B(449),4)
 assert.equal(A(450),B(450))
 assert.equal(A(451)-B(451),-4)
 for(const [j,s] of steps.entries()){
  const values=expected[j].map(String)
  const check=v=>assess(s,{value:JSON.stringify(v),note:''})
  assert.ok(check(values).ok)
  for(const [i,c] of s.cells.entries()){
   const wrong=values.slice()
   wrong[i]=c.choices.find(x=>x!==c.key)||'0'
   const r=check(wrong)
   assert.equal(r.ok,false)
   assert.deepEqual(r.marks,values.map((_,k)=>k!==i))
   assert.equal(r.quiz,undefined)
   assert.equal(r.why,'')
  }
 }
})
test('Смета · пробелы в суммах и десятичная запятая, запрет подмены полей',()=>{
 const check=v=>assess(steps[2],{value:JSON.stringify(v),note:''})
 assert.ok(check(['6 600','11,00','7 200','12']).ok)
 assert.throws(()=>check(['6600','11','7200']))
 assert.throws(()=>check(['','11','7200','12']))
})