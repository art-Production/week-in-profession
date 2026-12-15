import {apiRoot} from './apiRoot'
import {useEffect,useState} from 'react'
import {Button,Modal} from '@week/ui'
import {Share2,CheckCircle2,Copy} from 'lucide-react'
import {account,call,flush} from './sync'
import './insights.css'
type Snapshot={result:{name:string;version:number;demo:boolean;works:string[];total:number};expires:number;token?:string}
function Card({data}:{data:Snapshot}){
 const r=data.result
 return <article className="proofCard"><small>НЕДЕЛЯ В ПРОФЕССИИ · {r.demo?'ДЕМО':'СТАЖИРОВКА'}</small><h2>{r.name}</h2>
 <b>Самостоятельных работ — {r.works.length} из {r.total}</b>
 {r.works.map((x,i)=><div key={i}><CheckCircle2 size={18}/>{x}</div>)}
 <small>Версия {r.version} · Учебная проба</small></article>
}
const expiry=(n:number)=>'Ссылка действует до '+new Date(n).toLocaleString('ru-RU')
export function Shared({token}:{token:string}){
 const [data,set]=useState<Snapshot>(),[error,warn]=useState('')
 useEffect(()=>{
 const c=new AbortController()
 fetch(apiRoot+'view',{method:'POST',credentials:apiRoot.startsWith('/expert/')?'same-origin':'omit',signal:c.signal,headers:{'X-Week':'1','Content-Type':'application/json'},body:JSON.stringify({token})}).then(async r=>{
 if(r.ok)set(await r.json())
 else warn(r.status===404?'Ссылка отозвана, истекла или указана неверно.':'Не удалось открыть результат.')
 }).catch(()=>{if(!c.signal.aborted)warn('Проверь подключение и обнови страницу.')})
 return ()=>c.abort()
 },[token])
 return <main className="wrap proofPage"><section className="panel"><h1>Результат профпробы</h1>{data?<><Card data={data}/><p>{expiry(data.expires)}</p></>:<p role="status">{error||'Открываем результат…'}</p>}<a className="btn primary" href="./">Попробовать профессию</a></section></main>
}
export function nextStep(ticket:string){void flush().then(()=>call('next',{ticket})).catch(()=>{})}
export function Share({ticket}:{ticket:string}){
 const [open,show]=useState(false),[busy,wait]=useState(false),[data,set]=useState<Snapshot>(),[message,notify]=useState('')
 const url=data?.token?location.origin+location.pathname+'#shared/'+data.token:''
 async function run(op:string){
 wait(true);notify('')
 try{
 await flush()
 if(op==='revoke'){await call('revoke',{ticket});set(v=>v&&({...v,expires:0,token:undefined}));notify('Доступ закрыт. Прежняя ссылка больше не работает.')}
 else set(await call<Snapshot>(op,{ticket}))
 }catch(e){notify((e as Error).message)}finally{wait(false)}
 }
 return <><Button tone="white" onClick={()=>{set(undefined);show(true);void run('preview')}}><Share2 size={18}/>Поделиться</Button>
 {open&&<Modal title="Поделиться результатом" close={()=>{if(!busy){show(false);set(undefined)}}}>
 <p>Любой, у кого есть ссылка, увидит только эту карточку. Имя, ответы, переписка и личные впечатления останутся закрыты.</p>
 {!account?.profile&&<small>Гостевая ссылка закроется при входе или регистрации.</small>}
 {data&&<><Card data={data}/>{data.expires>0?<p>{expiry(data.expires)}. Новая ссылка заменит прежнюю.</p>:<p>Доступ закрыт. Новая ссылка будет действовать 7 дней.</p>}
 {url&&<label>Ссылка для просмотра<input readOnly value={url} onFocus={e=>e.target.select()}/></label>}
 <div className="chips">{url&&<Button disabled={busy} onClick={async()=>{try{await navigator.clipboard.writeText(url);notify('Ссылка скопирована')}catch{notify('Выдели и скопируй ссылку из поля выше.')}}}><Copy size={16}/>Копировать</Button>}
 {!url&&<Button disabled={busy||!data.result.works.length} onClick={()=>void run('share')}>{data.expires?'Заменить ссылку':'Создать ссылку'}</Button>}
 {!!data.expires&&<Button tone="quiet" disabled={busy} onClick={()=>void run('revoke')}>Отозвать ссылку</Button>}</div></>}
 <p role="status">{busy?'Проверяем доступ…':message}</p>
 </Modal>}</>
}