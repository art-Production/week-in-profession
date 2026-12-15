import {conditions} from './course'
import {account} from './sync'
import {useState} from 'react'
import {ArrowLeft,Map,Tablet,IdCard,UserRound} from 'lucide-react'
import {Button,Modal,Prose} from '@week/ui'
import {Pad,type Tab} from './Tablet'
import {Scene} from './Scene'
import {empty,freshProgress} from './engine'
import type {Progress,Story} from './story'
import type {Published} from './course'
import {useAI} from './AI'
import {useSound} from './sound'
export function CourseRoom({course,ticket,i,name,grade,stories,save,scene,show,children}:{course:Published;ticket?:string;i:number;name:string;grade?:number;stories:Progress[];save:(x:Progress[])=>void;scene:boolean;show:(v:boolean)=>void;children:React.ReactNode}){
 const [panel,set]=useState<Tab|'pass'|'plan'|''>('')
 const s=course.steps[i],p=stories[i]||freshProgress(),ai=useAI(),sound=useSound(!!panel||scene,true)
 const facts=s.material,lines=s.dialogue||[]
 const questions=lines.length?lines.map(x=>[x.question,x.reply]):[['Что нужно сделать?',s.task],['С чего начать?',s.hint]]
 const locked=lines.length>p.asked.length
 const graph:Story={
 welcome:{speaker:'Артём',mood:'happy',text:s.title.trim().replace(/([^.!?…])$/,'$1.')+' '+s.lesson,next:'alert'},
 alert:{speaker:s.actor,mood:s.mood,text:s.line,next:'brief'},
 brief:{speaker:'Артём',mood:'mentor',text:s.task,task:true}}
 function patch(x:Partial<Progress>){const all=stories.slice();all[i]={...p,...x};save(all)}
 function open(t:Tab){sound.unlock();set(t);if(t==='inbox')patch({read:true})}
 function close(){if(!ai.busy)set('')}
 function task(){show(false);set(locked?'team':'');window.scrollTo(0,0)}
 const chat=()=>{const q=p.draft.trim()
 const receive=(r:string)=>{patch({draft:'',chat:[...p.chat,[q,r]]});sound.ping()}
 if(ticket&&ai.allow&&ai.available)void ai.ask('chat',{id:ticket==='demo-analysis'?course.id:ticket,level:(grade||account?.profile?.grade||9)>9?'Повышенная':'Базовая',grade:grade||account?.profile?.grade||9},{done:Array(i),current:empty(),chats:[]},receive,q,true)
 else receive(s.hint)}
 return <div className={'explore courseRun '+(scene&&ticket?'stage-view':'')}>
 <div className="bar journey-tools"><div>{ticket&&<a href="#history" className="btn white" aria-label="Мои пробы"><ArrowLeft/></a>}<Button tone="white" onClick={()=>set('plan')}><Map/>{course.steps.length===1?'Демо':'Этап '+(i+1)+' из '+course.steps.length}</Button></div>
 <div><Button tone="white" aria-label="Мой пропуск" onClick={()=>set('pass')}><IdCard/><span>Мой пропуск</span></Button><Button onClick={()=>open('board')}><Tablet/>Планшет{!p.read&&<small>1</small>}</Button></div></div>
 {scene?<Scene key={i+p.node} shift={graph} step={i+1} mailFrom={s.actor} p={p} save={patch} paused={!!panel} open={open} task={task} sound={sound}/>:locked?<section className="panel"><h2>Интервью · {s.actor}</h2><p>Для протокола осталось задать вопросов — {lines.length-p.asked.length}.</p><Button onClick={()=>open('team')}>К разговору</Button></section>:children}
 {panel==='pass'?<Modal title="Мой пропуск" variant="pass" close={close}><div className="badge"><div className="badge-top">ЗАВОД НАПИТКОВ <span>№ {(ticket||course.id).slice(0,6).toUpperCase()}</span></div><UserRound size={76}/><h2>{name||'Стажёр'}</h2><b>{course.name}</b><div className="barcode"/><div className="badge-end">{course.area}</div></div></Modal>:panel==='plan'?<Modal title="Маршрут стажировки" close={close}><p>{conditions(course.settings)}</p>{course.steps.map((x,j)=><p key={j}>{j<i?'✓ ':j===i?'→ ':''}{j+1}. {x.title}</p>)}</Modal>:panel&&<Pad tab={panel} close={close} go={open} busy={ai.busy} notification={k=>k==='inbox'&&!p.read||k==='team'&&locked} sound={sound}>
 <h3>{s.title}</h3>
 {panel==='board'&&<><Prose>{s.task}</Prose><p>Результат · {s.artifact}</p><Button onClick={task}>{locked?'К интервью':'К заданию'}</Button></>}
 {panel==='facts'&&<><Prose>{facts}</Prose><Prose>{s.lesson}</Prose><Button tone="white" onClick={()=>patch({pin:!p.pin})}>{p.pin?'Открепить':'Закрепить'}</Button></>}
 {panel==='inbox'&&course.steps.slice(0,i+1).reverse().map((x,j)=><div key={j} className="reply"><b>{x.actor} · {x.title}</b><Prose>{x.line}</Prose></div>)}
 {panel==='team'&&<><b>{s.actor}</b>{p.asked.map(j=><div key={j} className="reply"><b>{questions[j]?.[0]}</b><Prose>{questions[j]?.[1]}</Prose></div>)}{questions.map(([q],j)=>!p.asked.includes(j)&&<button key={j} className="option" onClick={()=>{patch({asked:[...p.asked,j]});sound.ping()}}>{q}</button>)}{!locked&&<Button onClick={task}>К заданию</Button>}</>}
 {panel==='chat'&&<>{stories.slice(0,i).map((old,j)=>old?.chat.length?<details key={j}><summary>{course.steps[j].title}</summary>{old.chat.map(([q,r],k)=><p key={k}>{q} — {r}</p>)}</details>:null)}{p.chat.map(([q,r],j)=><div className="reply" key={j}><b>{q}</b><Prose>{r}</Prose></div>)}
 {ticket&&ai.control('Помощь GigaChat')}<div className="chatCompose"><textarea rows={2} placeholder="Напиши Артёму…" aria-label="Вопрос наставнику" maxLength={400} value={p.draft} disabled={ai.busy} onChange={e=>patch({draft:e.target.value})}/><Button disabled={ai.busy||!p.draft.trim()} onClick={chat}>{ai.busy?'Артём отвечает…':ticket&&ai.allow&&ai.available?'Отправить':'Показать подсказку'}</Button></div>{ai.error&&<p>{ai.error}</p>}</>}
 </Pad>}
 </div>
}