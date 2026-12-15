import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {randomUUID} from 'node:crypto'
import {gateway} from '../apps/ai/gateway.mjs'
import {reference,empty} from '../apps/web/src/engine.ts'

async function setup(t){
 const calls=[]
 const api=gateway({file:':memory:',enabled:true,adapter:{async run(args){calls.push(args);return {value:{text:'Сравни две строки журнала.'},charge:'charged'}},stop(){}}})
 const server=createServer(api.handle)
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 t.after(()=>{server.close();api.close()})
 const url='http://127.0.0.1:'+server.address().port
 async function client(){
 let cookie=''
 const request=async(path,body,status=200)=>{
 const r=await fetch(url+path,{method:body?'POST':'GET',headers:{cookie,'X-Week':'1','Content-Type':'application/json'},body:JSON.stringify(body)})
 if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
 const data=await r.json()
 assert.equal(r.status,status,JSON.stringify(data).slice(0,120))
 return data
 }
 await request('/status')
 return request
 }
 return {client,calls,url}
}
test('Профиль без почты, изоляция гостей, два устройства и конфликт версий',async t=>{
 const {client}=await setup(t),one=await client(),two=await client()
 const load={op:'load'},a=await one('/account',load),b=await two('/account',load)
 const login={login:'проверка',password:randomUUID(),name:'Тест',grade:9}
 const user=await one('/account',{op:'register',uid:a.uid,...login})
 assert.equal(user.profile.name,'Тест')
 const save={op:'save',uid:user.uid,data:{...a.data,saved:[1]},rev:0}
 await one('/account',save)
 await one('/account',save,409)
 await two('/account',save,409)
 await two('/account',{op:'login',uid:b.uid,...login,password:'badpassword'},401)
 const other=await two('/account',{op:'login',uid:b.uid,...login})
 assert.deepEqual(other.data.saved,[1])
 const guest=await one('/account',{op:'logout',uid:user.uid})
 assert.deepEqual(guest.data.saved,[])
 assert.equal(guest.profile,null)
})
test('Сертификат инженера выдаётся один раз за шесть выполненных работ',async t=>{
 const {client}=await setup(t),request=await client(),a=await request('/account',{op:'load'})
 const done=Array.from({length:6},(_,i)=>({...empty(),checked:true,ran:true,values:{...reference(i),question:'Когда?',note:'Сверить',diff0:'Совпало',diff1:'Совпало',diff2:'Совпало',diff3:'Совпало'}}))
 const save=rev=>request('/account',{op:'save',rev,uid:a.uid,data:{...a.data,engineering:[{id:a.uid,name:'Тест',lab:{done}}]}})
 done[2].skipped=true
 assert.equal((await save(0)).awards.length,0)
 done[2].skipped=false
 const award=(await save(1)).awards[0]
 assert.ok(award.serial)
 assert.deepEqual((await save(2)).awards,[award])
})
test('Демо аналитика, серверная проверка и изоляция контекста наставника',async t=>{
 const {client,calls}=await setup(t),request=await client()
 const demo=await request('/studio',{op:'demo'})
 assert.equal(demo.steps.length,1)
 const s=demo.steps[0]
 assert.equal(s.dialogue.length,3)
 assert.equal(s.cells[0].key,undefined)
 const answer={value:JSON.stringify(s.cells.map((c,i)=>c.choices[i%2?0:1])),note:''}
 assert.equal((await request('/studio',{op:'demoAnswer',answer})).ok,true)
 await request('/ask',{kind:'chat',course:true,step:0,id:randomUUID(),attempt:demo.id,question:'С чего начать интервью?',consent:true})
 assert.equal(calls[0].ctx.role,'Системный аналитик')
 assert.doesNotMatch(JSON.stringify(calls[0].ctx),/495|датчик|ручную сверку/i)
})
test('Карточка открывается без сессии, замена, отзыв и удаление прекращают доступ',async t=>{
 const {client,url}=await setup(t),owner=await client(),other=await client()
 const a=await owner('/account',{op:'load'}),b=await other('/account',{op:'load'})
 const ticket='demo-analysis',demo=await owner('/studio',{op:'demo'})
 const answer={value:JSON.stringify(demo.steps[0].cells.map((c,i)=>c.choices[i%2?0:1])),note:'секрет'}
 const data={...a.data,courses:{[ticket]:{title:'секрет',state:{name:'секрет',answers:[answer],i:1,interest:'секрет'}}}}
 await owner('/account',{op:'save',uid:a.uid,data,rev:0})
 const act=op=>owner('/account',{op,uid:a.uid,ticket})
 const view=async(token,status)=>{
 const res=await fetch(url+'/view',{method:'POST',headers:{'X-Week':'1','Content-Type':'application/json'},body:JSON.stringify({token})})
 assert.equal(res.status,status)
 return res.json()
 }
 await other('/account',{op:'share',uid:b.uid,ticket},404)
 const preview=await act('preview'),first=await act('share')
 const card=await view(first.token,200)
 assert.deepEqual(card.result,preview.result)
 assert.doesNotMatch(JSON.stringify(card),/секрет|ticket|uid|interest|token/)
 const second=await act('share')
 await view(first.token,404)
 await view(second.token,200)
 await act('revoke')
 await view(second.token,404)
 const last=await act('share')
 await owner('/account',{op:'save',uid:a.uid,rev:1,data:a.data})
 await view(last.token,404)
 await owner('/studio',{op:'statistics',role:'author'},403)
 await owner('/account',{op:'save',uid:a.uid,data,rev:2})
 const guest=await act('share')
 await owner('/account',{op:'register',uid:a.uid,login:'ученик',name:'Тест',grade:9,password:randomUUID(),transfer:false})
 await view(guest.token,404)
})
