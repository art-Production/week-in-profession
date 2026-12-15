import {useAI} from './AI'
import {loadLab,ready,requests,cardComplete,type Work} from './engine'
import {content} from './engineering'
import {useEffect,useRef,useState} from 'react'
import {Mail,MessagesSquare,ClipboardList,FolderOpen,Send,Pin,UserRound,Volume2,Check,LockKeyhole} from 'lucide-react'
import {Button,Modal,Prose} from '@week/ui'
import {shift,initialMail,questions,mentorReply,type Progress} from './story'
import type {Attempt} from './catalog'
import type {AudioControls} from './sound'
export const tools=[
 ['board','Задачи',ClipboardList],['inbox','Почта',Mail],['team','Коллеги',MessagesSquare],['facts','Материалы',FolderOpen],['chat','Наставник',UserRound],['settings','Настройки',Volume2]
] as const
export type Tab=typeof tools[number][0]
export function Letter(){return <div className="reply"><b>Вера · Мастер смены</b><Prose>«{initialMail}»</Prose><small>Письмо № 24-1 · Снимок от Олега</small></div>}
type Props={change:(patch:Partial<Work>)=>void;a:Attempt;p:Progress;patch:(s:Partial<Progress>)=>void;tab:Tab;go:(tab:Tab)=>void;close:()=>void;task:()=>void;sound:AudioControls}
export function TabletView({change:updateWork,a,p,patch,tab,go,close,task,sound}:Props){
 const ai=useAI()
 const [draft,setDraft]=useState(p.draft)
 const log=useRef<HTMLDivElement>(null)
 const lab=loadLab(a),i=lab.done.length,d=content[i],work=lab.current
 const prompts=[['На что обратить внимание?',d.hint1],['Как разбить задачу на шаги?',d.hint2],['Что нужно передать?',d.assignment]]
 const sent=work.requests||[]
 const canRequest=i===0&&a.stage==='case'&&!work.checked&&cardComplete(work.values)
 function request(n:number){
  if(!canRequest||sent.at(-1)===n)return
  updateWork({requests:[...sent,n],values:{...work.values,question:requests[n].message}})
  sound.ping()
 }
 const redirected=p.decision!==undefined
 const first=redirected?shift.choice.choices![p.decision!].label:''
 const notification=(k:Tab)=>k==='inbox'&&!p.read||k==='team'&&redirected&&!p.seen
 useEffect(()=>{
  if(tab==='inbox'&&!p.read)patch({read:true})
  if(tab==='team'&&!p.seen&&redirected)patch({seen:true})
 },[tab])
 useEffect(()=>{if(log.current)log.current.scrollTop=log.current.scrollHeight},[tab,p.chat.length,p.asked.length,sent.length])
 function send(s:string){
  const q=s.trim()
  if(!q||q.length>2000||ai.busy)return
  const pair:[string,string]=[q,i===0?mentorReply(q,a,p):/пример|проще/i.test(q)?d.lesson:/шаг|помог/i.test(q)?d.hint2:d.hint1]
  function save(text:string){
   pair[1]=text?'GigaChat · '+text:'Подсказка · '+pair[1]
   patch({draft:'',chat:[...p.chat,pair]});setDraft('');sound.ping()
  }
  if(ai.allow&&ai.available&&ai.remaining>0)void ai.ask('chat',a,lab,save,q)
  else save('')
 }
 return <Pad tab={tab} go={go} busy={ai.busy} notification={notification} close={close} sound={sound}>
 {i>0&&tab!=='settings'&&<details className="archives"><summary>Архив смены</summary>{lab.chats.map((old,j)=><details key={j}><summary>{content[j].title}</summary><Prose>{content[j].line}</Prose>
 {old.decision!==undefined&&<Prose>{shift.choice.choices![old.decision].label}</Prose>}
 {old.asked.map(n=><Prose key={n}>{j?[content[j].hint1,content[j].hint2,content[j].assignment][n]:questions[n][1]}</Prose>)}
 {lab.done[j].requests?.map((n,k)=><div key={k}><Prose>{requests[n].message}</Prose><Prose>{requests[n].reply}</Prose></div>)}
 {old.chat.map(([q,r],n)=><div key={n}><Prose>{q}</Prose><Prose>{r}</Prose></div>)}
 {content[j].sources.map(s=><small key={s}>{s}<br/></small>)}</details>)}</details>}
 {tab==='board'&&<>
 <small>ПАРТИЯ № 24　 /　 ЭТАП {i+1}</small><h3>{d.title}</h3>
 <Prose>{d.assignment}</Prose>
 <div className="checklist">{[[p.read,'Прочитать письмо смены'],[i?p.trail.includes('alert'):redirected,i?'Прочитать вводную':'Ответить Олегу в сцене'],[p.opened,'Получить задание от Артёма'],...(i?[[!ready(i,work),'Заполнить работу']]:[[cardComplete(work.values),'Заполнить карточку'],[!!work.values.question,'Запросить данные у Олега']]),[work.checked,'Сверить с разбором']].map(([done,label])=><div key={String(label)}><span>{done?<Check size={16}/>:null}</span>{label}</div>)}</div>
 <div className="chips"><Button onClick={p.opened?task:close}>{p.opened?(work.checked?'К разбору':'Открыть задание'):'Продолжить разговор'}</Button><Button tone="quiet" disabled={ai.busy} onClick={()=>go('inbox')}>К письму</Button></div>
 <small>Дальше · {content[i+1]?.title||"Итоги стажировки"}</small></>}
 {!i&&tab==='inbox'&&<><small>ВХОДЯЩИЕ　 /　 № 24-1</small><h3>Сигнал о недоливе</h3><Letter/>
 <button className="attachment" disabled={ai.busy} onClick={()=>go('facts')}><FolderOpen/>Снимок дисплея · Б</button>
 <div className="chips"><Button disabled={ai.busy} onClick={()=>go('team')}>Написать Олегу</Button></div></>}
 {!i&&tab==='team'&&<><h3>Олег · Оператор линии</h3>
 <div className="thread" ref={log} role="log"><Prose>Я передал Вере снимок с линии. Проверь, пожалуйста, показание у бутылки Б.</Prose>
 {redirected&&<><Prose className="mine">{first}</Prose><Prose>{p.decision===0?'Уточню время. Сам дисплей целиком в кадр не попал.':'Подожди, мы ещё не сверили момент съёмки. Я проверю записи.'}</Prose></>}
 {p.asked.map(i=><div key={i}><Prose className="mine">{questions[i][0]}</Prose><Prose>{questions[i][1]}</Prose></div>)}
 {sent.map((n,k)=><div key={k}><Prose className="mine">{requests[n].message}</Prose><Prose>{requests[n].reply}</Prose></div>)}</div>
 {canRequest?<><b>{sent.length?'Уточнить сообщение':'Как запросишь данные?'}</b>
 {requests.map((r,n)=>n!==sent.at(-1)&&<button className="option" key={n} onClick={()=>request(n)}>{r.message}</button>)}
 {sent.length>0&&<Button onClick={close}>К карточке случая</Button>}</>:<>
 {questions.map(([question],i)=>!p.asked.includes(i)&&<button key={i} className="option" onClick={()=>{patch({asked:[...p.asked,i]});sound.ping()}}>{question}</button>)}
 {p.asked.length===questions.length&&<small>Олег вернулся к линии. Ответы добавлены в материалы.</small>}</>}</>}
 {!i&&tab==='facts'&&<><div className="page-title"><h3>Материалы смены</h3><Button tone={p.pin?'lime':'white'} aria-pressed={p.pin} onClick={()=>patch({pin:!p.pin})}><Pin/>{p.pin?'Закреплено':'Закрепить'}</Button></div>
 <div className="meter"><small>Бутылка Б　 /　 Партия № 24</small><strong>473 мл</strong>Фрагмент дисплея · Время не видно</div>
 <Prose>Норма готового продукта — от 495 до 505 мл включительно.</Prose>
 <button className="option" disabled={ai.busy} onClick={()=>go('inbox')}>Источник · Письмо Веры № 24-1</button>
 {sent.length>0&&<Prose className="reply">Олег · {requests[sent.at(-1)!].reply}</Prose>}
 {redirected&&<Prose className="reply">{p.decision===0?'Запросили время замера у оператора.':'Гипотеза о недоливе требует проверки.'}</Prose>}
 {p.asked.map(i=><Prose key={i}><b>Олег. </b>{questions[i][1]}</Prose>)}
 <small><LockKeyhole size={14}/> Полный журнал откроется на следующем этапе.</small></>}
 {i>0&&tab==='inbox'&&<><small>ПИСЬМО № 24-{i+1}</small><h3>{d.title}</h3><div className="reply"><b>{d.npc} · Смена</b><Prose>{d.line}</Prose></div><Prose>{d.hook}</Prose><Button disabled={ai.busy} onClick={()=>go('facts')}>Открыть материалы</Button></>}
 {i>0&&tab==='facts'&&<><h3>{d.title}</h3>{d.sources.map(s=><div key={s} className="fact">{s}</div>)}<Button tone="quiet" onClick={()=>patch({pin:!p.pin})}><Pin/>{p.pin?'Открепить':'Закрепить'}</Button></>}
 {i>0&&tab==='team'&&<><h3>{d.npc} · Смена</h3><div className="thread" ref={log}><Prose>{d.line}</Prose>{p.asked.map(j=><div key={j}><Prose className="mine">{prompts[j][0]}</Prose><Prose>{prompts[j][1]}</Prose></div>)}</div>
 {prompts.map(([text],j)=>!p.asked.includes(j)&&<button className="option" key={j} onClick={()=>{patch({asked:[...p.asked,j]});sound.ping()}}>{text}</button>)}</>}
 {tab==='chat'&&<><h3>Артём · Наставник</h3>{ai.control('Разрешаю передать GigaChat вопрос и историю этого этапа · Осталось '+ai.remaining+' из 10')}
 {ai.available&&(!ai.allow||!ai.remaining)&&<small>Сейчас доступны локальные подсказки</small>}
 <div className="thread" ref={log} role="log"><Prose>Чем помочь? Сейчас разбираем задание «{d.title}».</Prose>
 {p.chat.map(([q,r],i)=><div key={i}><Prose className="mine">{q}</Prose><Prose>{r}</Prose></div>)}</div>
 <div className="suggest">{['Объясни проще','Разбей на шаги',i?'Дай подсказку':'Какая норма?'].map(t=><button key={t} disabled={ai.busy} onClick={()=>send(t)}>{t}</button>)}</div>
 <form onSubmit={e=>{e.preventDefault();send(draft)}} className="composer">
 <input disabled={ai.busy} aria-label="Вопрос наставнику" placeholder="Напиши Артёму…" maxLength={2000} value={draft} onChange={e=>{setDraft(e.target.value);patch({draft:e.target.value})}}/>
 <Button type="submit" aria-label="Отправить" disabled={ai.busy||!draft.trim()}><Send/></Button></form>
 <small>Не указывай личные данные. Переписка сохраняется вместе с пробой.</small></>}
 </Pad>
}
export function Pad({children,tab,go,busy,notification,close,sound}:Pick<Props,'tab'|'go'|'close'|'sound'>&{children:React.ReactNode;busy:boolean;notification:(tab:Tab)=>boolean}){
 const {prefs,change,system,error}=sound
 return <Modal title="Рабочий планшет" variant="tablet" close={close}>
 <div className="pad">
 <div className="dock" aria-label="Разделы планшета">{tools.map(([k,label,Icon])=>
 <button key={k} aria-pressed={tab===k} disabled={busy} onClick={()=>go(k)}><Icon size={20}/>{label}{notification(k)&&<i aria-label="Новое сообщение"/>}</button>)}</div>
 <div className="workspace" key={tab}>
 {children}
 {tab==='settings'&&<><h3>Звук и движение</h3>
 <label className="speed">Появление текста<select value={prefs.speed} onChange={e=>change({speed:Number(e.target.value)})}><option value={30}>Обычное</option><option value={13}>Быстрое</option><option value={0}>Весь текст сразу</option></select></label>
 {([['music','Фоновая музыка'],['plant','Звуки цеха'],['pings','Уведомления'],['motion','Анимации']] as const).map(([k,t])=><label className="switch" key={k}>{t}<input type="checkbox" checked={prefs[k]} onChange={e=>change({[k]:e.target.checked})}/></label>)}
 {system&&<Prose>В системе включено уменьшение движения. Реплики показываются сразу.</Prose>}
 {error&&<Prose role="status">{error}</Prose>}</>}
 </div></div></Modal>
}
