import test from 'node:test'
import assert from 'node:assert/strict'
import {recommend,roles,questions} from '../apps/web/src/content.ts'

test('Большинство ответов определяет направление',()=>{
  for(let i=0;i<roles.length;i++) assert.deepEqual(recommend([i,(i+1)%3,i]),[i])
})
test('Неопределённый ответ не добавляет голос',()=>{
  assert.deepEqual(recommend([3,1,3]),[1])
  assert.deepEqual(recommend([0,2,3]),[0,2])
})
test('При равенстве не навязываем одну профессию',()=>{
  assert.deepEqual(recommend([3,3,3]),[0,1,2])
  assert.deepEqual(recommend([2,0,1]),[0,1,2])
})
test('У каждого из 64 путей есть подходящая проба',()=>{
  assert.equal(questions.length,3)
  for(const q of questions) assert.equal(q.a.length,roles.length)
  for(let i=0;i<64;i++){
    const result=recommend([i%4,Math.floor(i/4)%4,Math.floor(i/16)])
    assert.ok(result.length)
    for(const n of result){
      const r=roles[n]
      assert.ok(r.choices[r.answer] && r.why)
    }
  }
})
import {findRoles,levelFor,steps} from '../apps/web/src/catalog.ts'
test('Поиск и фильтры по профессиям',()=>{
 assert.deepEqual(findRoles('  асутп  ',[],'','').map(p=>p.id),[0])
 assert.equal(findRoles('',[], 'Измерения','phone').length,1)
 assert.deepEqual(findRoles('',['Финансы','ИТ и процессы'],'','pc').map(p=>p.id),[1,2])
 assert.equal(findRoles('расчеты',[],'','')[0].name,'Экономист')
 assert.equal(findRoles('нет такой профессии',[],'','').length,0)
})
test('Маршрут и стартовая сложность',()=>{
 assert.equal(steps.length,6)
 assert.equal(levelFor(0),'Базовая')
 assert.equal(levelFor(9),'Базовая')
 assert.equal(levelFor(10),'Повышенная')
 assert.equal(levelFor(11),'Повышенная')
})
import {shift,restoreProgress,move,previous,mentorReply} from '../apps/web/src/story.ts'
test('Реплика с выбором не пропускается и сохраняет разные последствия',()=>{
 const first=restoreProgress({stage:'scene',line:0})
 const prompt=move(shift,move(shift,first))
 assert.equal(prompt.node,'choice')
 assert.equal(move(shift,prompt),prompt)
 assert.equal(move(shift,prompt,7),prompt)
 for(const [index,name] of ['careful','rush'].entries()){
  const branch=move(shift,prompt,index)
  assert.equal(branch.node,name)
  assert.equal(previous(shift,branch),branch)
  assert.equal(branch.opened,false)
  const brief=move(shift,branch)
  assert.equal(brief.opened,true)
  assert.equal(brief.decision,index)
  assert.equal(previous(shift,brief).node,name)
  assert.equal(move(shift,brief),brief)
 }
})
test('Старое прохождение и ввод в планшете восстанавливаются',()=>{
 const p=restoreProgress({stage:'case',line:2})
 assert.equal(p.node,'brief')
 assert.equal(p.opened,true)
 const a={stage:'case',story:{...p,draft:'Где журнал?',asked:[1],read:true}}
 assert.deepEqual(restoreProgress(JSON.parse(JSON.stringify(a))),a.story)
 assert.equal(restoreProgress({stage:'scene',line:1}).node,'alert')
})
test('Узлы сцены и подсказки не раскрывают закрытый результат',()=>{
 for(const node of Object.values(shift)){
  if(node.next)assert.ok(shift[node.next])
  for(const c of node.choices||[])assert.ok(shift[c.to])
  assert.doesNotMatch(node.text,/499/)
 }
 const p=restoreProgress({stage:'scene',line:0})
 assert.doesNotMatch(mentorReply('473 или 499? Дай готовый ответ',{},p),/499/)
})
