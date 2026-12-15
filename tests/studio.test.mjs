import {generatedTask,deliveryTimes} from '../apps/ai/studio.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {gateway} from '../apps/ai/gateway.mjs'
import {issues} from '../apps/web/src/course.ts'
import {template} from '../apps/ai/templates.mjs'
async function stand(t,dev=true){
 const api=gateway({file:':memory:',dev,enabled:true,adapter:{stop(){},async run({key,ctx}){
  if(key==='G15')return {value:{value:'Замени 600 на 360.'}}
  if(key==='G16')return {value:{kind:'choice',intro:'Вводная',line:'Сообщение',task:'Действие',material:'Условия',solution:'А',alternative:'Б',unit:'',hint:'Шаг',why:'Разбор',effect:'Итог'}}
  if(key==='G05')return {value:{intro:'Вводная',line:'Сообщение',task:'Действие'}}
  if(key==='G03')return {value:{steps:Array.from({length:6},(_,n)=>({action:'Этап '+n,output:'Форма',tool:'form'})),final:'Что запомнилось?'}}
 }}})
 const server=createServer(api.handle)
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 t.after(()=>{server.close();api.close()})
 return async(op,fields={},status=200)=>{
  const response=await fetch('http://127.0.0.1:'+server.address().port+'/studio',{method:'POST',headers:{'X-Week':'1','Content-Type':'application/json'},body:JSON.stringify({role:'author',op,...fields})})
  const result=await response.json()
  assert.equal(response.status,status,op+' '+result.error)
  return result
 }
}
test('Публикация требует прохождения, сверки и прав, версия закрепляется за попыткой',async t=>{
 const call=await stand(t)
 const {id,rev,data}=await call('create',{template:'economy'})
 assert.deepEqual(issues(data),[])
 const state={id,rev},publish={...state,role:'publisher'},approve={...state,role:'reviewer',confirm:true}
 assert.deepEqual(await call('catalog'),[])
 await call('publish',publish,400)
 await call('approve',approve,400)
 await call('proof',{...state,answers:[]},400)
 const answers=data.steps.map(s=>({value:s.answer,note:'Поставщик А выгоднее, потому что общая сумма заказа меньше.'}))
 await call('proof',{...state,answers})
 await call('approve',{...state,confirm:true},403)
 await call('approve',approve)
 await call('publish',publish)
 const [row]=await call('catalog')
 assert.equal(row.name,'Экономист')
 const {ticket,course}=await call('start',{id,version:rev})
 assert.equal(course.source,undefined)
 assert.equal(course.steps[0].answer,undefined)
 const edited=await call('save',{...state,data:{...data,name:'Новая редакция'}})
 assert.equal(edited.approved,null)
 assert.equal(edited.proof,null)
 assert.equal((await call('revision',{id,rev:2,version:1})).name,'Экономист')
 await call('save',{...state,data},409)
 await call('publish',{...publish,rev:2},400)
 await call('withdraw',{...publish,rev:2})
 assert.deepEqual(await call('catalog'),[])
 await call('start',{id,version:1},409)
 assert.equal((await call('resume',{ticket})).name,'Экономист')
 assert.equal((await call('answer',{ticket,index:2,answer:{value:'0',note:''}})).ok,false)
 for(const [index,answer] of answers.entries())assert.ok((await call('answer',{ticket,index,answer})).ok)
 const restored=await call('restore',{id,rev:2,version:1})
 assert.equal(restored.rev,3)
 assert.equal(restored.data.name,'Экономист')
 assert.equal(restored.proof,null)
})
test('Шаблон С1 доступен только в редакторе. Предложения не меняют черновик',async t=>{
 const call=await stand(t)
 const {id,rev,data}=await call('create',{template:'analyst'})
 assert.ok(issues(data).length)
 const state={id,rev}
 const {patch,token}=await call('generate',{...state,mode:'week'})
 assert.equal(patch.steps.length,6)
 assert.equal(patch.steps[3].line,'Сообщение')
 assert.ok(patch.steps.every(s=>s.material&&s.hint&&s.why&&s.effect&&s.options.includes(s.answer)))
 assert.deepEqual((await call('get',state)).data,data)
 const saved=await call('save',{...state,data:{...data,...patch},token})
 assert.equal(saved.log[0].detail.mode,'week')
 await call('save',{id,rev:2,data,token},400)
 await call('generate',{id,rev:2,index:0,mode:'shorten'},400)
})
test('На сервере без авторизации доступны только опубликованные материалы',async t=>{
 const call=await stand(t,false)
 await call('list',{},403)
 await call('create',{template:'economy'},403)
 assert.deepEqual(await call('catalog'),[])
})
test('Ошибки при повторе названия, пустых вариантах и некорректном эталоне',()=>{
 const c=template('economy')
 c.steps[1].title=c.steps[0].title
 c.steps[0].options[0]=''
 c.steps[2].answer='1.2.3'
 for(const n of [0,1,2])assert.ok(issues(c).some(x=>x.step===n))
})
test('Генерация недели расходует семь вызовов, при отказе до вызова резерв возвращается',async t=>{
 const call=await stand(t)
 const initial=await call('budget')
 const {id,rev}=await call('create',{template:'economy'})
 await call('generate',{id,rev,mode:'week'})
 const after=await call('budget')
 assert.equal(after.used-initial.used,7)
 assert.equal(initial.remaining-after.remaining,7)
 await call('generate',{id,rev,mode:'hints',index:9},400)
 assert.equal((await call('budget')).remaining,after.remaining)
 await call('budget',{role:'reviewer'},403)
})
test('Условия сохраняются в версии, неверные настройки блокируются',async t=>{
 const call=await stand(t)
 const {id,rev,data}=await call('create',{template:'economy'})
 const settings={mode:'challenge',minutes:10,level:'advanced',attempts:1}
 await call('save',{id,rev,data:{...data,settings:{...settings,minutes:0}}},400)
 await call('save',{id,rev,data:{...data,settings}})
 const state={id,rev:2}
 const answers=data.steps.map(s=>({value:s.answer,note:'Поставщик А выгоднее, потому что общая сумма заказа меньше.'}))
 await call('proof',{...state,answers})
 await call('approve',{...state,role:'reviewer',confirm:true})
 await call('publish',{...state,role:'publisher'})
 const {ticket}=await call('start',{id,version:2})
 await call('save',{...state,data})
 assert.deepEqual((await call('resume',{ticket})).settings,settings)
 await call('begin',{index:2,ticket})
 const r=await call('answer',{ticket,index:2,answer:{value:'0',note:''},request:'a'.repeat(36),expected:0})
 assert.equal(r.closed,'attempts')
 assert.equal((await call('begin',{ticket,index:2})).closed,'attempts')
})

test('Л-17 · составной тариф, условия расчёта и варианты решения',()=>{
 const material='2000 рублей плюс 30 рублей за километр, путь 60 км'
 const task={material,kind:'number',solution:'2000 + 30 * 60',unit:'руб.',task:'Рассчитайте стоимость',line:'Проверьте смету',intro:'Посчитаем',hint:'Сначала найди переменную часть',why:'Добавляем фиксированную часть',effect:'Смета будет неточной'}
 const draft=generatedTask(task,4,material)
 assert.equal(draft.answer,'3800')
 assert.equal(draft.task,'Рассчитай стоимость')
 assert.equal(draft.line,'Проверь смету')
 for(const solution of ['30/0','30*90','30+','30*60;','30*60*Infinity']){
  assert.throws(()=>generatedTask({...task,solution},4,material+' 0'))
 }
 assert.throws(()=>generatedTask({...task,material:'30 руб.'},4,material))
 assert.throws(()=>generatedTask({...task,kind:'choice',solution:'А',alternative:'а'},4,material))
})

test('Л-17 · прибытие и задержка появляются только на нужном этапе',()=>{
 const source='Приём с 10:00 до 11:00. Машина выезжает в 09:00, едет 90 минут. Задержка на 45 минут.'
 assert.equal(deliveryTimes(source,'Масса'),'')
 assert.equal(deliveryTimes(source,'Время прибытия'),'Расчёт для проверки. Прибытие 10:30.')
 assert.match(deliveryTimes(source,'Задержка'),/11:15.*15\./)
 assert.equal(deliveryTimes(source+source,'Задержка'),'')
})

test('Демостенд · две гостевые сессии изолированы без ключей ролей',async t=>{
 const old=process.env.WEEK_EXPERT
 process.env.WEEK_EXPERT='1'
 const api=gateway({file:':memory:',dev:false,enabled:false,adapter:{stop(){}}})
 const server=createServer(api.handle)
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 t.after(()=>{server.close();api.close();if(old===undefined)delete process.env.WEEK_EXPERT;else process.env.WEEK_EXPERT=old})
 const base='http://127.0.0.1:'+server.address().port
 const headers={'X-Week':'1','Content-Type':'application/json'}
 const session=async()=> (await fetch(base+'/status',{headers})).headers.get('set-cookie').split(';')[0]
 const call=async(cookie,op,body={},status=200)=>{
  const response=await fetch(base+'/studio',{method:'POST',headers:{...headers,cookie},body:JSON.stringify({role:'author',op,...body})})
  const result=await response.json()
  assert.equal(response.status,status,op+' '+result.error)
  return result
 }
 const a=await session(),b=await session()
 await call('','list',{},403)
 const {id}=await call(a,'create',{template:'economy'})
 assert.equal((await call(a,'list',{role:'reviewer'}))[0].id,id)
 assert.deepEqual(await call(b,'list'),[])
 await call(b,'get',{id},404)
 await call(b,'withdraw',{id,role:'publisher'},404)
})
