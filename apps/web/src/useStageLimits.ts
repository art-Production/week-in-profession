import {useEffect,useRef,useState} from 'react'
import type {Answer,Settings,QuizItem} from './course'
import {api} from './CoursePlayer'
export type Result={marks?:boolean[];quiz?:QuizItem[];ok:boolean;why:string;effect:string;used?:number;closed?:'time'|'attempts';accepted?:Answer;remainingMs?:number|null}
type Clock={i:number;used:number;end:number|null;error?:string}
export function useStageLimits(cfg:Settings,ticket:string|undefined,i:number,active:boolean,busy:boolean,review:Result|undefined,receive:(r:Result)=>void,why:string){
 const [clock,set]=useState<Clock>(),[now,tick]=useState(Date.now),[nonce,refresh]=useState(0)
 const previous=useRef<Clock|undefined>(undefined)
 const latest=useRef(receive);latest.current=receive
 const limited=!!(cfg.minutes||cfg.attempts)
 const state=clock?.i===i?clock:undefined
 const used=state?.used||0
 const end=state?.end
 const seconds=end?Math.max(0,Math.ceil((end-now)/1000)):null
 const expired=seconds===0&&cfg.mode==='challenge'
 const done=!!(review?.ok||review?.closed)
 const request=useRef<{i:number;answer:string;id:string;used:number}|undefined>(undefined)
 function reset(r:Result){
 const n=Date.now();tick(n)
 const x={i,used:r.used||0,end:r.remainingMs==null?null:n+r.remainingMs}
 previous.current=x;set(x)
 }
 useEffect(()=>{
 if(!active||!limited||done)return
 let alive=true
 if(ticket){
 set(undefined)
 api<Result>({op:'begin',ticket,index:i}).then(r=>{
 if(!alive)return
 reset(r)
 if(r.ok||r.closed)latest.current(r)
 }).catch(e=>{if(alive)set({i,used:0,end:null,error:e.message})})
 }else{
 if(previous.current?.i===i)set(previous.current)
 else reset({ok:false,why:'',effect:'',remainingMs:cfg.minutes?cfg.minutes*60000:null})
 }
 return ()=>{alive=false}
 },[ticket,i,active,limited,done,nonce])
 useEffect(()=>{
 if(!active||done||!end)return
 const timer=setInterval(()=>tick(Date.now()),500)
 return ()=>clearInterval(timer)
 },[active,done,end])
 useEffect(()=>{
 if(!expired||!active||done||busy)return
 if(ticket)refresh(n=>n+1)
 else latest.current({ok:false,why,effect:'Время вышло',closed:'time',used})
 },[expired,active,done,busy])
 async function check(answer:Answer,normal:()=>Promise<Result>){
 if(!limited)return normal()
 const key=JSON.stringify(answer)
 if(request.current?.i!==i||request.current.answer!==key||request.current.used!==used)request.current={i,answer:key,id:crypto.randomUUID(),used}
 const r=ticket?await api<Result>({op:'answer',index:i,ticket,answer,request:request.current.id,expected:used}):await normal()
 if(!ticket){
 r.used=used+1;r.remainingMs=end?Math.max(0,end-Date.now()):null
 if(!r.ok&&cfg.attempts&&r.used>=cfg.attempts){r.closed='attempts';r.why=why}
 }
 reset(r)
 return r
 }
 return {used,seconds,check,error:state?.error,retry:()=>refresh(n=>n+1),blocked:limited&&(!state||!!state.error||expired)}
}