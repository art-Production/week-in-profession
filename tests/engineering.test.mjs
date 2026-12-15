import test from 'node:test'
import assert from 'node:assert/strict'
import {advance,checks,ready,reference,runRule,ruleFor,readings,trial,empty,freshProgress,loadLab,carry,graph} from '../apps/web/src/engine.ts'
import {move} from '../apps/web/src/story.ts'
const base=()=>({current:empty(),done:[],chats:[]})
function work(i){
 const values={...reference(i),question:'Время?',note:'Повторить измерение'}
 if(i===4)trial.forEach((_,n)=>values['diff'+n]='Совпало')
 return {...empty(),values,ran:true,checked:true}
}
test('Промежуточный замер и повтор не становятся отдельными отклонениями',()=>{
 const rule=reference(3)
 assert.deepEqual(runRule(rule,readings),['Норма','Отложить','Норма','Отклонение','Повтор','Норма'])
 assert.deepEqual(runRule(rule,trial),['Норма','Норма','Отклонение','Повтор'])
 assert.deepEqual(runRule(rule,[['x','А','Неизвестен',473]]),['Уточнить'])
})
test('Границы включены, семантически эквивалентные цепочки разрешены',()=>{
 const w=work(3);w.values.order='102'
 assert.ok(checks(3,w,base()).every(r=>r.ok))
 assert.deepEqual(runRule(w.values,[494,495,505,506].map((n,j)=>[String(j),'Б','Завершён',n])),['Отклонение','Норма','Норма','Отклонение'])
 w.values.order='201'
 assert.equal(runRule(w.values,trial)[3],'Отклонение')
 assert.ok(checks(3,w,base()).some(r=>!r.ok))
})
test('Некорректные границы и дублирование узлов блокируют сдачу',()=>{
 for(const patch of [{low:'510'},{low:'0'},{low:'1.1'},{low:''},{order:'011'}]){
 const w=work(3);Object.assign(w.values,patch);assert.ok(ready(3,w))
 }
})
test('Отказ в переходе до проверки и окончание шестого шага',()=>{
 let lab=base()
 assert.equal(advance(lab,freshProgress()),lab)
 for(let i=0;i<6;i++){
  lab.current=work(i)
  assert.equal(ready(i,lab.current),'')
  assert.ok(checks(i,lab.current,lab).every(r=>r.ok))
  lab=advance(lab,freshProgress())
  if(i<5){
   const story=graph(lab)
   let p=freshProgress()
   for(let j=0;j<3;j++)p=move(story,p)
   assert.ok(p.opened)
  }
 }
 assert.equal(lab.done.length,6)
 assert.equal(advance(lab,freshProgress()),lab)
})
test('Ошибка верхней границы переходит в протокол и следующую сцену',()=>{
 const lab=base()
 lab.done=Array.from({length:5},(_,i)=>work(i))
 lab.done[3].values.f3='Не меньше 505'
 assert.equal(runRule(ruleFor(lab),trial)[1],'Отклонение')
 assert.ok(checks(4,lab.done[4],lab).some(r=>!r.ok))
 assert.match(carry(lab),/505/)
 lab.done[3].skipped=true
 assert.deepEqual(ruleFor(lab),reference(3))
})
test('Перенос черновика первой версии',()=>{
 const {current}=loadLab({source:'Мастер смены',phase:'Неизвестен',question:'Когда?'})
 assert.equal(current.values.f0,'Письмо Веры № 24-1')
 assert.equal(current.values.question,'Когда?')
 assert.ok(ready(0,current))
})


test('Карточка и запрос Олегу проверяются отдельно, учитывается последнее сообщение',async()=>{
 const {cardComplete,requests}=await import('../apps/web/src/engine.ts')
 const w=work(0)
 w.values.question=''
 assert.ok(cardComplete(w.values))
 assert.match(ready(0,w),/Олега/)
 w.requests=[]
 for(const n of [0,2,1]){
  w.requests.push(n)
  w.values.question=requests[n].message
  assert.ok(!ready(0,w))
  const rows=checks(0,w,base())
  assert.ok(rows.slice(0,3).every(r=>r.ok))
  assert.equal(rows.at(-1).ok,n===1)
 }
})

import {complete,report,plan} from '../apps/web/src/results.ts'
const shiftResult=()=>({...base(),done:Array.from({length:6},(_,i)=>work(i))})
test('Пропуски не дают подтверждения навыков',()=>{
 const l=shiftResult()
 l.done.forEach(w=>w.skipped=true)
 assert.ok(report(l).every(x=>!x.rows.length&&!x.fixed))
 assert.match(plan(l,9).reason,/только примеры/)
})
test('Итоговые интересы уточняют рекомендацию по впечатлениям',()=>{
 const l=shiftResult()
 l.done[0].reflection='Формулировать вопрос'
 assert.equal(plan(l,9).next[2],'#roles/analysis')
 const r={answers:[1,2,3,1],note:''}
 assert.ok(complete(r))
 assert.equal(plan(l,11,r).next[2],'#roles/economy')
 assert.match(plan(l,11,r).study,/ЕГЭ/)
 assert.match(plan(l,9,r).exercise,/505/)
 r.answers[1]=0
 assert.ok(!complete(r))
 assert.equal(plan(l,9,r).next[2],'#roles/analysis')
})
test('Исправленное решение и оставшаяся ошибка видны отдельно',()=>{
 const l=shiftResult()
 l.done[1].versions.push({...l.done[1].values,f0:'ошибка'})
 l.done[2].values.f0='ошибка'
 const rows=report(l)
 assert.ok(rows[1].fixed&&!rows[1].miss)
 assert.equal(rows[2].miss.actual,'ошибка')
 assert.equal(plan(l,9).exercise,rows[2].practice)
})
