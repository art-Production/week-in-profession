import {appStorage,storageKey} from './storage'
import {apiRoot} from './apiRoot'
import type {Attempt} from './catalog'
type Data={survey?:unknown;engineering:Attempt[];courses:ReturnType<typeof import('./CoursePlayer').sessions>;saved:number[]}
export type Award={ticket:string;serial:string;issued:number;person:string;role:string}
type Account={uid:string;profile:null|{login:string;name:string;grade:number};data:Data;rev:number;awards:Award[]}
export let account:Account|undefined
export let status='Загрузка'
const keys=['week.control.v1','week.courses.v1','week.bookmarks.1']
function read():Data{
 const [engineering,courses,saved]=keys.map((k,i)=>JSON.parse(appStorage.getItem(k)||(i===1?'{}':'[]')))
 return {engineering,courses,saved,survey:JSON.parse(appStorage.getItem('week.survey.1')||'null')||undefined}
}
function put(d:Data){
 if(d.survey)appStorage.setItem('week.survey.1',JSON.stringify(d.survey));else appStorage.removeItem('week.survey.1')
 ;[d.engineering,d.courses,d.saved].forEach((v,i)=>appStorage.setItem(keys[i],JSON.stringify(v)))
}
function notify(text:string){status=text;window.dispatchEvent(new Event('week-sync'))}
export async function call<T=Account>(op:string,body:object={}){
 const r=await fetch(apiRoot+'account',{keepalive:op==='save'&&JSON.stringify(body).length<24000,method:'POST',headers:{'X-Week':'1','Content-Type':'application/json'},body:JSON.stringify({op,uid:account?.uid,...body})})
 const v=await r.json()
 if(!r.ok)throw Error(v.error)
 return v as T
}
function adopt(a:Account){
 account=a
 appStorage.setItem('week.owner',a.uid)
 appStorage.setItem('week.rev',String(a.rev))
 appStorage.removeItem('week.dirty')
 put(a.data)
 notify('Сохранено на сервере')
}
let running:Promise<void>|undefined,timer=0
export function changed(){
 appStorage.setItem('week.dirty','1')
 notify('Сохраняем…')
 clearTimeout(timer);timer=window.setTimeout(()=>void flush().catch(()=>{}),350)
}
export async function flush():Promise<void>{
 if(running){await running;return flush()}
 if(!appStorage.getItem('week.dirty'))return
 if(!account||account.uid!==appStorage.getItem('week.owner')){notify('Нет связи с профилем. Обнови страницу.');throw Error(status)}
 const data=read(),a=account
 running=call('save',{rev:a.rev,data,device:innerWidth<600?'phone':innerWidth<1000?'tablet':'desktop'}).then(x=>{
 a.rev=x.rev;a.awards=x.awards;a.data=data
 appStorage.setItem('week.rev',String(x.rev))
 if(JSON.stringify(data)===JSON.stringify(read())){appStorage.removeItem('week.dirty');notify('Сохранено на сервере')}
 }).catch(e=>{notify('Сохранено локально. '+e.message);throw e}).finally(()=>{running=undefined})
 await running
}
export async function boot(){
 try{
 await fetch(apiRoot+'status',{headers:{'X-Week':'1'}})
 const a=await call('load'),old=appStorage.getItem('week.owner')
 if(!old||old===a.uid&&appStorage.getItem('week.dirty')){
 account=a;appStorage.setItem('week.owner',a.uid)
 if(old&&Number(appStorage.getItem('week.rev'))!==a.rev&&JSON.stringify(a.data)!==JSON.stringify(read())){
 a.rev=Number(appStorage.getItem('week.rev'));notify('Версии различаются. Выбери копию в профиле.');return
 }
 if(!old&&a.rev>0){adopt(a);return}
 if(old&&JSON.stringify(a.data)===JSON.stringify(read())){adopt(a);return}
 appStorage.setItem('week.rev',String(a.rev));changed()
 }else adopt(a)
 }catch{notify('Сервер недоступен. Прогресс хранится на устройстве.')}
}
export async function resolveVersion(local:boolean){
 const a=await call('load')
 if(a.uid!==account?.uid)throw Error('Сессия изменилась')
 if(local){account=a;changed();await flush()}else adopt(a)
 location.reload()
}
export async function access(op:string,fields:object,transfer:boolean){
 await flush()
 const guest=read(),a=await call(op,{...fields,transfer})
 adopt(a)
 if(transfer&&op!=='logout'){
 const d=a.data
 put({survey:d.survey||guest.survey,engineering:[...d.engineering,...guest.engineering.filter(x=>!d.engineering.some(y=>y.id===x.id))],courses:{...guest.courses,...d.courses},saved:Array.from(new Set([...guest.saved,...d.saved]))})
 changed();await flush()
 }
 location.reload()
}
window.addEventListener('storage',e=>{if(e.key===storageKey('week.owner')&&e.newValue!==account?.uid)location.reload()})
window.addEventListener('online',()=>void flush().catch(()=>{}))
document.addEventListener('visibilitychange',()=>{if(document.hidden)void flush().catch(()=>{})})
window.addEventListener('pagehide',()=>void flush().catch(()=>{}))
