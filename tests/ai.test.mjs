import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {randomUUID} from 'node:crypto'
import {gateway} from '../apps/ai/gateway.mjs'
import {context} from '../apps/ai/context.mjs'
import {content} from '../apps/web/src/engineering.ts'
import {reference} from '../apps/web/src/engine.ts'
import {spawnSync} from 'node:child_process'
test('Внешний контекст ограничен текущей сценой и назначением',()=>{
 const b={step:0,kind:'chat',history:['клиент'],facts:{secret:'приватное'},name:'Алиса'}
 for(const [question,key] of [['Вопрос','M01'],['Объясни проще','M02'],['Разбей на шаги','M03'],['Пример','M04'],['дай ответ','M05']]){
  const [k,v]=context({...b,question})
  assert.equal(k,key)
  assert.deepEqual(v.history,[])
  assert.doesNotMatch(JSON.stringify(v),/Алиса|приватное|499/)
 }
 assert.throws(()=>context({...b,question:'почта user@example.org'}))
 assert.throws(()=>context({...b,kind:'G03',question:'создай'}))
})
test('Разбор всех этапов, итоги и роль используют разные шаблоны',()=>{
 const works=Array.from({length:6},(_,i)=>({values:{...reference(i),question:'Время?',note:'Проверить показание',diff0:'Совпало',diff1:'Совпало',diff2:'Совпало',diff3:'Совпало'}}))
 for(let i=0;i<6;i++)assert.equal(context({kind:'review',step:i,works:works.slice(0,i+1)})[0],i===5?'R03':'R07')
 const quiz={done:'yes',...Object.fromEntries(content[0].quiz.slice(0,2).map(q=>[q.id,q.correct]))}
 assert.equal(context({kind:'quiz',step:0,quiz})[0],'R05')
 assert.throws(()=>context({kind:'quiz',step:0,quiz:{}}))
 assert.equal(context({kind:'study',works,step:5})[0],'R10')
 assert.equal(context({kind:'review',works:works.slice(0,1),step:0,previous:{...works[0].values,f0:'ошибка'}})[0],'R04')
 works[0].values.f0='ошибка'
 assert.equal(context({kind:'review',step:0,works:works.slice(0,1)})[0],'R01')
 assert.equal(context({kind:'summary',works,step:5})[0],'R07')
 const [k,v]=context({kind:'recommend',works,step:5,answers:[2,2,2,2]})
 assert.equal(k,'R09')
 assert.equal(v.candidate,'Экономист')
 assert.doesNotMatch(JSON.stringify(v),/Проверить показание/)
})
test('Гостевой API, согласие, резервы, дубликаты и лимит в двух вкладках',async t=>{
 let n=0
 const api=gateway({file:':memory:',enabled:true,adapter:{stop(){},async run({ctx}){
  assert.ok(ctx.history.length<=6)
  n++
  if(n===1)return {charge:'released',error:'setup'}
  return {charge:'charged',value:{text:'Сверь стадию.'}}
 }}})
 const server=createServer(api.handle)
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 t.after(()=>{server.close();api.close()})
 const url='http://127.0.0.1:'+server.address().port
 const headers={'X-Week':'1','Content-Type':'application/json'}
 const status=()=>fetch(url+'/status',{headers})
 const b={attempt:randomUUID(),consent:true,kind:'chat',step:0,question:'Как проверить?'}
 const ask=(id=randomUUID(),consent=true)=>fetch(url+'/ask',{method:'POST',headers,body:JSON.stringify({...b,id,consent})}).then(r=>r.status)
 assert.equal(await ask(),403)
 headers.Cookie=(await status()).headers.get('set-cookie').split(';')[0]
 assert.equal(await ask(randomUUID(),false),400)
 assert.equal(await ask(),502)
 const id=randomUUID()
 assert.equal(await ask(id),200)
 assert.equal(await ask(id),409)
 const codes=await Promise.all(Array.from({length:11},()=>ask()))
 assert.equal(codes.filter(c=>c===200).length,9)
 assert.equal(codes.filter(c=>c===429).length,2)
 assert.equal((await (await status()).json()).remaining,0)
})
test('Python · шаблоны, OAuth, обработка ответов и генерация',()=>{
 const r=spawnSync(process.env.PYTHON||'python',['-X','utf8','test_ai.py'],{cwd:'apps/ai',encoding:'utf8'})
 assert.equal(r.status,0,r.stderr)
})