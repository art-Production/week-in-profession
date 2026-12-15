import {useEffect,useState} from 'react'
import {ArrowRight,MessageCircle,Volume2,Mail,Pin} from 'lucide-react'
import {Button,Prose} from '@week/ui'
import {type Story,previous,move,moods,type Progress} from './story'
import type {Tab} from './Tablet'
import type {AudioControls} from './sound'
type Props={mailFrom?:string;shift:Story;step:number;p:Progress;save:(p:Progress)=>void;paused:boolean;open:(tab:Tab)=>void;task:()=>void;sound:AudioControls}
export function Scene({mailFrom,shift,step,p,save,paused,open,task,sound}:Props){
 const node=shift[p.node]
 const [hidden,hide]=useState(document.hidden)
 const speed=sound.animate?sound.prefs.speed:0
 const [count,type]=useState(speed?p.offset:node.text.length)
 const complete=count>=node.text.length||!speed
 const prior=previous(shift,p)
 useEffect(()=>{
  if(paused)return
  const onKey=(event:KeyboardEvent)=>{
   if(event.repeat||event.altKey||event.metaKey||event.ctrlKey||event.target!==document.body)return
   if(event.key===' '||event.key==='Enter'){event.preventDefault();advance()}
  }
  window.addEventListener('keydown',onKey)
  return ()=>window.removeEventListener('keydown',onKey)
 })
 useEffect(()=>{
  const visibility=()=>hide(document.hidden)
  document.addEventListener('visibilitychange',visibility)
  return ()=>document.removeEventListener('visibilitychange',visibility)
 },[])
 useEffect(()=>{
  if(paused||hidden||complete)return
  const timer=setInterval(()=>type(n=>Math.min(n+1,node.text.length)),speed)
  return ()=>clearInterval(timer)
 },[paused,hidden,speed,complete,node])
 useEffect(()=>{
  const offset=complete?node.text.length:count
  if(offset!==p.offset&&(paused||hidden||complete||offset%8===0))save({...p,offset})
 },[count,paused,hidden,complete])
 function advance(i?:number){
  if(!complete){type(node.text.length);return}
  if(node.task){task();return}
  if(node.choices&&i===undefined)return
  const next=move(shift,p,i)
  if(node.choices||next.node==='alert')sound.ping()
  save(next)
 }
 return <div className={'factory novel '+(sound.animate?'animated':'')}>
 {Object.entries(moods).map(([mood,label])=><img key={mood} className="actor" hidden={mood!==node.mood} src={'./art/'+mood+'.png'} alt={'Артём · '+label}/>)}
 <div className="scene-tools">
 <button onClick={()=>open('chat')}><MessageCircle/>Наставник</button>
 <button onClick={()=>open('settings')} aria-label="Звук и движение"><Volume2/></button>
 </div>
 {(!p.read||p.pin)&&<button className="scene-note" onClick={()=>open(p.read?'facts':'inbox')}>{p.read?<Pin/>:<Mail/>}{p.read?'Материалы':mailFrom?mailFrom+' · Новое письмо':step===1?'Вера · Новое письмо':'Новое письмо'}</button>}
 <div className="speech"><b>{node.speaker}<span> · {node.speaker!=='Артём'?'Сообщение':'Наставник'}</span></b>
 <small className="emotion">{node.speaker!=='Артём'?'':moods[node.mood]}</small>
 <div className="utterance" onClick={()=>advance()}><Prose aria-hidden="true">{node.text.slice(0,complete?undefined:count)}<span style={{visibility:'hidden'}}>{complete?'':node.text.slice(count)}</span></Prose><span className="sr" role="status">{node.text}</span></div>
 <div className="bar">
 <Button tone="quiet" disabled={prior===p} onClick={()=>save(prior)}>Назад</Button>
 {complete&&node.choices?<div className="answers">{node.choices.map((c,i)=><Button key={i} onClick={()=>advance(i)}>{c.label}</Button>)}</div>:
 <Button tone="lime" onClick={()=>advance()}>{!complete?'Показать текст':node.task?'К заданию':'Дальше'}<ArrowRight/></Button>}
 </div></div></div>
}
