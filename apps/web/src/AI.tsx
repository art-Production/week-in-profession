import {apiRoot} from './apiRoot'
import {flush} from './sync'
import {useEffect,useRef,useState} from 'react'
import {Button,Prose} from '@week/ui'
import type {Attempt} from './catalog'
import type {Lab,Work} from './engine'
import './ai.css'
type Kind='quiz'|'study'|'chat'|'review'|'summary'|'recommend'
const headers={'X-Week':'1','Content-Type':'application/json'}
let status:Promise<{enabled:boolean;remaining:number}>|undefined
function check(){
 if(!status)status=fetch(apiRoot+'status',{headers}).then(r=>r.json()).finally(()=>{status=undefined})
 return status
}
function pack(w:Work,n:number){
 if(w.skipped)return {values:{} as Record<string,string>,skipped:true,sent:false}
 const values=Object.fromEntries(Object.entries(w.values).filter(([k])=>/^(f\d+|diff\d+|order|unknown|low|high)$/.test(k)||k==='question'&&w.requests?.length||k==='note'&&n===5))
 if(n===0&&!values.question)values.question='Архив'
 if(n===5&&!values.note)values.note='Текст скрыт'
 return {values,skipped:w.skipped,sent:!!w.requests?.length}
}
export function useAI(){
 const [available,setAvailable]=useState(false),[remaining,count]=useState(0),[allow,consent]=useState(false)
 const [busy,wait]=useState(false),[error,fail]=useState('')
 const abort=useRef<AbortController|null>(null)
 useEffect(()=>{
  let active=true
  check().then(data=>{if(active){setAvailable(data.enabled===true);count(data.remaining)}}).catch(()=>{})
  return ()=>{active=false;abort.current?.abort()}
 },[])
 async function ask(kind:Kind,a:Pick<Attempt,'id'|'grade'|'level'|'final'>,lab:Lab,receive:(s:string)=>void,question?:string,course=false,courseStep?:number){
  if(!available||!allow||abort.current)return
  const controller=new AbortController()
  abort.current=controller;wait(true);fail('')
  const timer=setTimeout(()=>controller.abort('timeout'),20000)
  try{
   if(courseStep!==undefined)await flush()
   const body=courseStep!==undefined?{kind,course:true,step:courseStep,attempt:a.id,id:crypto.randomUUID(),consent:true}:{course,kind,id:crypto.randomUUID(),attempt:a.id,step:Math.min(5,lab.done.length),advanced:a.level==='Повышенная',upper:a.grade>=10,consent:true,question,
    quiz:kind==='quiz'?lab.current.quiz:undefined,
    previous:kind==='review'&&!lab.current.skipped&&lab.current.versions.length&&lab.done.length<5?pack({...lab.current,values:lab.current.versions.at(-1)!},lab.done.length).values:undefined,
    works:kind==='chat'||kind==='quiz'?undefined:(kind==='review'?[...lab.done,lab.current]:lab.done).map((w,n)=>{
     const x=pack(w,n)
     if(n===5&&kind!=='review')x.values.note='Текст скрыт'
     return x
    }),answers:kind==='recommend'?a.final?.answers:undefined}
   const r=await fetch(apiRoot+'ask',{headers,method:'POST',signal:controller.signal,body:JSON.stringify(body)})
   const data=await r.json()
   if(!r.ok||!data.text)throw Error(data.error)
   if(!controller.signal.aborted){count(data.remaining);receive(data.text)}
  }catch(e){
   if(!controller.signal.aborted||controller.signal.reason==='timeout'){
    fail(e instanceof Error&&e.message==='limit'?'Дневной лимит исчерпан.':e instanceof Error&&e.message==='input'?'Проверь текст и убери личные данные.':'GigaChat не ответил или ответ не прошёл проверку.')
    if(kind==='chat')receive('')
   }
  }finally{clearTimeout(timer);abort.current=null;wait(false)}
 }
 return {available,allow,busy,ask,error,remaining,control:(label:string)=>
  available?<div className="aiControl"><label><input type="checkbox" checked={allow} disabled={busy} onChange={e=>consent(e.target.checked)}/><span>{label}</span></label>
  {busy&&<small role="status">Артём готовит ответ…</small>}{error&&<small role="status">{error} Доступен локальный разбор.</small>}</div>:<small>GigaChat не подключён · Локальные подсказки</small>}
}
export function Comment({a,lab,kind}:{a:Attempt;lab:Lab;kind:Exclude<Kind,'chat'>}){
 const ai=useAI()
 const [text,set]=useState('')
 if(!ai.available)return null
 const review=kind==='review'
 return <div className="reply">
 <b>Артём · GigaChat</b>
 {text?<Prose>{text}</Prose>:<>
 {ai.control(kind==='quiz'?'Разрешаю отправить ответы завершённого мини-теста':review?'Разрешаю отправить решения для разбора'+(lab.done.length===5&&!lab.current.skipped?', включая записку без личных данных':''):'Разрешаю отправить результаты заданий'+(kind==='recommend'?' и выбранные ответы без личной заметки':''))}
 <Button tone="white" disabled={!ai.allow||ai.busy} onClick={()=>ai.ask(kind,a,lab,set)}>{kind==='quiz'?'Пояснить ответ мини-теста':kind==='study'?'Связать с учёбой':review?'Пояснить проверку':kind==='summary'?'Обсудить итоги':'Объяснить рекомендацию'}</Button></>}
 </div>
}