import test from 'node:test'
import assert from 'node:assert/strict'
import {blank,assess,memoKey,studentText,windowFor,noteAdvice} from '../apps/web/src/course.ts'
const memo={...blank(),tool:'memo',task:'Вычисли опоздание и подготовь сообщение',material:'Приём до 11:00. Машина прибудет в 11:15.',options:['Нет задержки','Опоздание 15 минут.'],answer:'Опоздание 15 минут.',why:'Сравните время с границей.'}
test('Записка проверяет число, факт и обращение. Ключ не принимается вместо расчёта',()=>{
 assert.deepEqual(memoKey(memo),{unit:'мин',value:'15'})
 const note='Опоздание 15 минут. Сможете принять машину?'
 assert.ok(assess(memo,{value:'15',note}).ok)
 for(const a of [{value:'15',note:'тест'},{value:'15',note:'Опоздание 15 минут.'},{value:'45',note},{value:'15',note:'Опоздание 45 минут. Сможете принять машину?'},{value:memo.answer,note}])assert.equal(assess(memo,a).ok,false)
 assert.ok(assess(memo,{value:memo.answer,note:'Ранее зачтено'},true).ok)
 assert.equal(memoKey({...memo,answer:'15 минут или 20 минут'}),undefined)
})
test('Проверка интервала, в том числе через полночь, без изменения обычных вопросов',()=>{
 const s={...blank(),options:['10:30','11:30'],answer:'10:30',task:'Проверь окно',material:'С 10:00 до 11:00'}
 assert.ok(assess(s,{value:'10:30',note:'Да'}).ok)
 assert.ok(!assess(s,{value:'10:30',note:'Нет'}).ok)
 assert.ok(!assess(s,{value:'11:30',note:'Нет'}).ok)
 assert.ok(windowFor(s).includes('11:00'))
 assert.ok(windowFor({...s,material:'23:30–00:30'}).includes('00:15'))
 assert.equal(windowFor({...s,task:'Какое время?'}),undefined)
})
test('Тексты существующих курсов и обратная связь к записке',()=>{
 const stage=studentText({...blank(),title:'Масса.',hint:'Сначала умножьте вес. Подсчитайте итог.'})
 assert.equal(stage.title,'Масса')
 assert.equal(stage.hint,'Сначала умножь вес. Подсчитай итог.')
 assert.ok(noteAdvice('просто набор посторонних слов','Датчик показал 473 мл'))
 assert.equal(noteAdvice('Сверю датчик, потому что измерение неполное','Датчик показал 473 мл'),'')
})

import {economyContext} from '../apps/ai/economy-context.mjs'
test('В общий итог и учебную рекомендацию не попадают записка, имя и личная рефлексия',()=>{
 const course={name:'Диспетчер',activity:'Доставка',steps:Array(6).fill({...memo,title:'Задание',artifact:'Уведомление'})}
 const state={name:'Личное имя',interest:'Приватно',i:6,reviews:Array(6).fill({ok:true}),answers:Array(6).fill({value:'15',note:'Опоздание 15 минут. Сможете принять машину?'})}
 const db={prepare:q=>({get:()=>({data:JSON.stringify(q.includes('vault')?{courses:{id:{state}}}:course)})})}
 const ask=kind=>economyContext(db,'owner',{attempt:'id',step:5,kind})
 assert.equal(ask('review')[0],'R03')
 assert.equal(ask('summary')[0],'R07')
 assert.equal(ask('study')[0],'R10')
 assert.doesNotMatch(JSON.stringify([ask('summary'),ask('study')]),/Приватно|Личное имя|Сможете/)
 state.answers[5].note+=' Меня зовут Саша.'
 assert.throws(()=>ask('review'))
 state.answers[5].note='Опоздание 15 минут. Сможете принять машину? mail@example.com'
 assert.throws(()=>ask('review'))
})
