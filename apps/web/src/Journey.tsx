import {account} from './sync'
import {CourseHistory,sessions} from './CoursePlayer'
import {Summary} from './Summary'
import {Workshop,Past} from './Workshop'
import {advance,freshProgress,loadLab,graph,type Work} from './engine'
import {Scene} from './Scene'
import {TabletView,type Tab} from './Tablet'
import {useSound} from './sound'
import {restoreProgress,type Progress} from './story'
import './novel.css'
import {Prose} from '@week/ui'
import {useState,useRef} from 'react'
import {Bot,Cat,Rabbit,Bird,ArrowRight,ArrowLeft,IdCard,Tablet,Map,LockKeyhole} from 'lucide-react'
import {Button,Modal} from '@week/ui'
import {levelFor,steps,type Attempt} from './catalog'
type Props={path:string;attempts:Attempt[];remove:(id:string)=>void;persist:(a:Attempt)=>boolean}
const avatars=[Bot,Cat,Rabbit,Bird]
const names=['Робот','Кот','Кролик','Птица']
function Pass({a}:{a:Attempt}){
 const Icon=avatars[a.avatar]
 return <div className="badge"><div className="badge-top">ЗАВОД НАПИТКОВ <span>№ {a.id.slice(0,6).toUpperCase()||'••••••'}</span></div>
 <div className="portrait"><Icon size={64}/></div>
 <small>ПРОПУСК СТАЖЁРА</small><h2>{a.name||'Стажёр'}</h2><Prose>Инженер АСУ ТП</Prose>
 <div className="barcode" aria-hidden="true"/><div className="badge-end">Отдел автоматизации · Партия № 24</div></div>
}
function Setup({attempts,persist}:Props){
 const [name,rename]=useState(account?.profile?.name||''),[grade,change]=useState(account?.profile?.grade||9),[avatar,pick]=useState(0),[manual,setLevel]=useState('')
 const [confirm,show]=useState(false)
 const busy=useRef(false)
 const draft:Attempt={id:'',grade,name:name.trim()||'Стажёр',avatar,level:manual||levelFor(grade),version:1,stage:'pass',line:0,source:'',phase:'',question:'',reviewed:false}
 function start(){
  if(busy.current)return
  busy.current=true
  const id=crypto.randomUUID()
  if(persist({...draft,id}))location.replace('#try/'+id)
  else busy.current=false
 }
 return <div className="explore"><a href="#roles/control" className="crumb"><ArrowLeft size={17}/>К описанию</a>
 <div className="split"><div className="panel"><h1>Твоя первая смена</h1>
 <Prose>Оформи пропуск в отдел автоматизации. Он сохранится вместе с пробой.</Prose>
 <label>Имя или псевдоним<input placeholder="Стажёр" maxLength={24} value={name} onChange={e=>rename(e.target.value)}/></label>
 <small>Необязательно. Фамилия и фото не нужны.</small>
 <fieldset><legend>Аватар</legend><div className="chips">{avatars.map((Icon,i)=><Button key={i} tone={i===avatar?'primary':'quiet'} aria-label={names[i]} aria-pressed={i===avatar} onClick={()=>pick(i)}><Icon/></Button>)}</div></fieldset>
 <label>Класс<select value={grade} onChange={e=>change(Number(e.target.value))}><option value={0}>Не указывать</option>{Array.from({length:11},(_,i)=><option value={i+1} key={i}>{i+1} класс</option>)}</select></label>
 <fieldset><legend>Сложность</legend><div className="chips">{['Базовая','Повышенная'].map(l=><Button key={l} tone={l===draft.level?'primary':'quiet'} aria-pressed={l===draft.level} onClick={()=>setLevel(l)}>{l}</Button>)}</div>
 <small>{draft.level==='Базовая'?'Подсказки по ходу задания.':'Меньше подсказок, больше самостоятельности.'}</small></fieldset>
 <Button tone="lime" onClick={()=>attempts.length?show(true):start()}>Получить пропуск <ArrowRight/></Button>
 </div><Pass a={draft}/></div>
 {confirm&&<Modal title="Начать ещё одну попытку?" close={()=>show(false)}><Prose>Предыдущая останется в разделе «Мои пробы».</Prose><Button onClick={start}>Да, начать новую</Button><a className="btn quiet" href={'#try/'+attempts[0].id}>Продолжить прежнюю</a></Modal>}</div>
}
export function Journey(props:Props){
 const {path,attempts,persist}=props
 const [panel,set]=useState('')
 const [tab,go]=useState<Tab>('board')
 const current=attempts.find(t=>t.id===path.slice(4))
 const sound=useSound(!!panel||current?.stage==='scene',!!current&&current.lab?.done.length!==6)
 function open(k:Tab){go(k);set('tablet')}
 if(path==='try/new')return <Setup {...props}/>
 if(path==='history')return <div className="explore"><h1>Мои пробы</h1><Prose>Всего · {attempts.length+Object.keys(sessions()).length}</Prose><CourseHistory/>
 {attempts.map(t=><div key={t.id} className="panel attempt-row"><a className="history" href={'#try/'+t.id}><div><b>Инженер АСУ ТП · {t.name}</b><br/><small>№ {t.id.slice(0,6).toUpperCase()} · {t.level} · {t.stage==='pass'?'Пропуск':steps[t.lab?.done.length||0]||'Смена завершена'}</small></div><ArrowRight/></a><Button tone="quiet" onClick={()=>set(t.id)}>Удалить</Button></div>)}
 {panel&&<Modal title="Удалить пробу?" close={()=>set('')}><Prose>Пропуск, ответы и прогресс этой попытки будут удалены из истории. Вернуть их не получится.</Prose><Button onClick={()=>set('')}>Оставить</Button><Button tone="quiet" onClick={()=>{props.remove(panel);set('')}}>Удалить пробу</Button></Modal>}
 <a className="btn primary" href="#roles">К профессиям</a></div>
 const a=current
 if(!a)return <div className="panel"><h2>Проба не найдена в истории</h2><a className="btn primary" href="#history">Мои пробы</a></div>
 const update=(patch:Partial<Attempt>)=>persist({...a,...patch})
 const lab=loadLab(a),index=lab.done.length
 if(index===6)return <Summary lab={lab} a={a} update={update}/>
 const shift=graph(lab)
 const p=restoreProgress(a,shift)
 function change(patch:Partial<Work>){
  update({lab:{...lab,current:{...lab.current,...patch}}})
 }
 function finish(){
  const next=advance(lab,p)
  if(next===lab)return
  sound.ping()
  update({lab:next,stage:next.done.length===6?'case':'scene',story:freshProgress(),line:0})
  window.scrollTo(0,0)
 }
 const save=(story:Progress)=>update({story})
 const task=()=>{if(p.opened){set('');update({stage:'case',story:p})}}
 const unread=Number(!p.read)+Number(p.decision!==undefined&&!p.seen)
 return <div className={a.stage==='scene'?'explore stage-view':'explore'}>
 <div className="bar journey-tools">
  <div><a className="btn white icon-btn" href="#history" title="К моим пробам" aria-label="К моим пробам"><ArrowLeft/></a>
   {a.stage!=='pass'&&<Button tone="white" onClick={()=>set('plan')}><Map/>Этап {index+1} из 6</Button>}
  </div>
  {a.stage!=='pass'&&<div>
   <Button tone="white" aria-label="Мой пропуск" title="Мой пропуск" onClick={()=>set('badge')}><IdCard/><span>Мой пропуск</span></Button>
   <Button onClick={()=>open('board')}><Tablet/>Планшет{unread>0&&<span className="unread" aria-label={"Новых сообщений: "+unread}>{unread}</span>}</Button>
  </div>}
 </div>
 {a.stage==='pass'?<div className="split"><div className="panel"><span className="kicker">Пропуск готов</span><h1>Добро пожаловать на завод!</h1><Prose>Ты стажёр в отделе автоматизации. Вместе с Артёмом проверь сигнал о недоливе. Первое сообщение мастера уже ждёт тебя в цехе.</Prose><Prose>Сложность · {a.level}</Prose><div className="chips"><Button onClick={()=>{sound.unlock();update({stage:'scene',story:p});sound.ping()}}>Войти в цех <ArrowRight/></Button><Button tone="quiet" onClick={()=>set('plan')}>Все этапы</Button></div></div><Pass a={a}/></div>:
 <>

 {a.stage==='scene'?<Scene shift={shift} step={index+1} key={index+'-'+p.node} {...{p,save,open,task,sound}} paused={!!panel}/>:
 <Workshop {...{a,lab,change,finish,open}} back={()=>update({stage:'scene'})}/>}
 </>}
 {panel==='tablet'&&<TabletView {...{a,p,tab,go,task,sound,change}} patch={patch=>save({...p,...patch})} close={()=>set('')}/>}
 {panel&&panel!=='tablet'&&<Modal variant={panel==="badge"?"pass":"standard"} title={panel==='plan'?'Маршрут стажировки':'Мой пропуск'} close={()=>set('')}>
 {panel==='plan'?<><ol className="steps">{[...steps,'Итог'].map((s,i)=><li key={s}>{i<index?<details><summary>{s} · {lab.done[i].skipped?'Пропущено':'Готово'}</summary><Past lab={lab} i={i}/></details>:<>{s}{i>index?<LockKeyhole size={15}/>:<small>Сейчас</small>}</>}</li>)}</ol><Prose>Завершённые работы доступны для просмотра.</Prose></>:<Pass a={a}/>}
 </Modal>}
 </div>
}
