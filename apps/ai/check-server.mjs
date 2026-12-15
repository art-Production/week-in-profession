// Explicit, sequential smoke test. Uses synthetic fixtures and a fresh guest session.
import {reference} from '../web/src/engine.ts'
import {randomUUID} from 'node:crypto'
import {content} from '../web/src/engineering.ts'
const base='http://127.0.0.1:'+(process.env.AI_PORT||5173)+'/api/ai'
const headers={'X-Week':'1','Content-Type':'application/json'}
const status=await fetch(base+'/status',{headers})
if(!(await status.json()).enabled)throw Error('AI unavailable')
headers.cookie=status.headers.get('set-cookie').split(';')[0]
const attempt=randomUUID()
const works=Array.from({length:6},(_,i)=>({values:{...reference(i),question:'Время?',note:'Повторить измерение для Н3.',diff0:'Совпало',diff1:'Совпало',diff2:'Совпало',diff3:'Совпало'}}))
const quiz={done:'yes',...Object.fromEntries(content[0].quiz.slice(0,2).map(q=>[q.id,q.correct]))}
async function request(kind,step,question){
 const body={kind,step,question,id:randomUUID(),attempt,consent:true}
 if(kind==='quiz')body.quiz=quiz
 else if(kind!=='chat')body.works=works.slice(0,step+1)
 if(kind==='recommend')body.answers=[2,2,2,2]
 const res=await fetch(base+'/ask',{method:'POST',headers,body:JSON.stringify(body)})
 const data=await res.json()
 console.log(kind,step,res.status,data.key||data.error,data.text?.slice(0,145))
 if(!res.ok)process.exitCode=1
}
await request('chat',0,'С чего начать?')
if(process.argv.includes('--full')){
 await request('chat',1,'Объясни проще')
 await request('chat',2,'Разбей на шаги')
 await request('chat',3,'Приведи пример')
 await request('chat',4,'Дай ответ')
 await request('review',5)
 await request('quiz',0)
 for(const kind of ['summary','study','recommend'])await request(kind,5)
}
