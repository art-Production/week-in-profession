import {appStorage} from './storage'
import {apiRoot} from './apiRoot'
import {Overview} from './Overview'
import {Clock3,MonitorSmartphone} from 'lucide-react'
import {GenericReport} from './GenericReport'
import {economyCourse} from './economy'
import {EconomyReport,EconomyAI,gap} from './EconomyReport'
import {useStageLimits,type Result} from './useStageLimits'
import {windowFor,memoAdvice,conditions,defaults,type Stage} from './course'
import {Share,nextStep} from './Share'
import {Certificate} from './Profile'
import {CourseRoom} from './CourseRoom'
import {account,changed} from './sync'
import {Sheet,SheetNotes,Quiz,unpack,type Pulse} from './Worksheet'
import {useEffect,useState} from 'react'
import {Button,Prose} from '@week/ui'
import {ArrowRight,ArrowLeft,BookOpen} from 'lucide-react'
import type {Answer,Published,PublicStage} from './course'
import './studio.css'
export async function api<T>(params:object,key=''):Promise<T>{
 const res=await fetch(apiRoot+'studio',{method:'POST',headers:{'Content-Type':'application/json','X-Week':'1','X-Studio-Key':key,'X-Week-File':'content' in params?'1':'0'},body:JSON.stringify(params)})
 const value=await res.json()
 if(!res.ok)throw Error(value.error||'Ошибка сервера')
 return value
}
export type Progress={grade?:number;reflection?:number[];reflectionDraft?:number[];stories?:import('./story').Progress[];working?:boolean;retries?:number[];pulses?:Pulse[];i:number;answers:Answer[];reviews:Result[];interest:string;name:string}
const empty=():Progress=>({i:0,answers:[],reviews:[],interest:'',name:''})
const store='week.courses.v1'
export function sessions():Record<string,{title:string;version:number;state:Progress}>{
 try{return JSON.parse(appStorage.getItem(store)||'{}')||{}}catch{return {}}
}
export function CourseHistory(){
 const [items,set]=useState(sessions)
 const [error,warn]=useState(false)
 return <>{Object.entries(items).map(([id,t])=><div key={id} className="panel attempt-row"><a className="history" href={id==='demo-analysis'?'#demo/analysis':'#run/'+id}><div><b>{t.title} · {t.state.name||'Стажёр'}</b><br/><small>Версия {t.version} · {id==='demo-analysis'?(t.state.i?'Демо завершено':'Демо'):t.state.i===6?'Итоги':'Этап '+(t.state.i+1)}</small></div><ArrowRight/></a><Button tone="quiet" onClick={()=>{if(confirm('Удалить эту попытку и её работы из истории?')){const all=sessions();delete all[id];try{appStorage.setItem(store,JSON.stringify(all));changed();set(all)}catch{warn(true)}}}}>Удалить</Button></div>)}{error&&<p role="alert">Не удалось обновить историю.</p>}</>
}
export function useCatalog(path:string){
 const [rows,set]=useState<Published[]>([])
 const [loaded,mark]=useState(false)
 const [error,warn]=useState(false)
 useEffect(()=>{let active=true
 if(path.startsWith('roles')||path.startsWith('course/'))api<Published[]>({op:'catalog'}).then(list=>{if(active){set(list);mark(true);warn(false)}}).catch(()=>{if(active)warn(true)})
 return ()=>{active=false}},[path])
 return {rows,error,loading:!loaded&&!error}
}
export function CourseCard({row,bookmark}:{row:Published;bookmark?:React.ReactNode}){
 const [grade,selectGrade]=useState(account?.profile?.grade||0),[name,set]=useState(account?.profile?.name||''),[error,warn]=useState(''),[busy,wait]=useState(false)
 const prior=Object.entries(sessions()).find(([,x])=>x.title===row.name&&x.state.i<6)
 async function start(){
  wait(true)
  try{
   const {ticket}=await api<{ticket:string}>({op:'start',id:row.id,version:row.version})
   appStorage.setItem(store,JSON.stringify({...sessions(),[ticket]:{title:row.name,version:row.version,state:{...empty(),grade,name:name.trim()||'Стажёр'}}}))
   changed();location.hash='run/'+ticket
  }catch(e){warn((e as Error).message);wait(false)}
 }
 const [setup,configure]=useState(false)
 const econ=row.name==='Экономист'&&row.area==='Финансы'
 return <div className="explore"><a href="#roles" className="crumb"><ArrowLeft size={17}/>К каталогу</a>
 {setup?<div className="split"><section className="panel"><h2>Пропуск стажёра</h2><label>Имя или псевдоним<input placeholder="Стажёр" maxLength={24} value={name} onChange={e=>set(e.target.value)}/></label><label>Класс<select value={grade} onChange={e=>selectGrade(Number(e.target.value))}><option value={0}>Не указывать</option>{[8,9,10,11].map(v=><option key={v} value={v}>{v} класс</option>)}</select></label><p>Войти в профиль можно и после начала пробы.</p><div className="chips"><Button disabled={busy} onClick={start}>Получить пропуск</Button>{prior&&<a href={'#run/'+prior[0]}>Продолжить</a>}</div>{error&&<p role="alert">{error}</p>}<Button tone="quiet" onClick={()=>configure(false)}>Назад к описанию</Button></section>
 <aside className="panel"><h2>{row.name}</h2><Prose>{conditions(row.settings)}</Prose></aside></div>:<>
 <div className="split"><section className="profile tone1"><div className="page-title"><b>6 заданий и итог</b>{bookmark}</div>
 <h1>{row.name}</h1><Prose className="lead">{row.brief}</Prose>
 <div className="facts"><span><Clock3/>{row.settings?.minutes?row.settings.minutes+' мин на этап':'15–20 минут на этап'}</span><span><MonitorSmartphone/>Телефон или компьютер</span></div>
 <h3>Что получится</h3><Prose>{econ?'Составишь смету, сравнишь поставщиков и объяснишь, когда выгоднее поменять решение.':'Соберёшь работы по проекту и сможешь поделиться итогом пробы.'}</Prose>
 <p>{conditions(row.settings)}</p>
 <div className="chips">{prior&&<a className="btn primary" href={'#run/'+prior[0]}>Продолжить</a>}<Button tone={prior?'white':'primary'} onClick={()=>{configure(true);window.scrollTo(0,0)}}>{prior?'Новая попытка':'Начать стажировку'}<ArrowRight/></Button></div>
 <small>Войди в профиль, чтобы продолжить пробу на другом устройстве.</small></section>
 <aside className="panel"><img className="tour" src="./art/hall.png" alt="Цех розлива"/><h3>Маршрут стажировки</h3><ol className="steps">{(row.route||Array.from({length:6},(_,i)=>'Этап '+(i+1))).map((title,i)=><li key={i}>{title}{prior&&prior[1].state.i>i&&<small>Завершён</small>}</li>)}</ol></aside></div>
 {econ&&<Overview id={1}/>}</>}</div>
}
export function Resume({ticket}:{ticket:string}){
 const demo=ticket==='demo-analysis'
 const [course,set]=useState<Published>(),[error,warn]=useState('')
 useEffect(()=>{api<Published>({op:demo?'demo':'resume',ticket}).then(set).catch(e=>warn(e.message))},[ticket])
 if(!demo&&!sessions()[ticket])return <a href="#history">Попытка не найдена в истории. К моим пробам</a>
 return course?<Player course={course} ticket={ticket} check={(index,answer)=>api({op:demo?'demoAnswer':'answer',index,answer,ticket})}/>:<p>{error||'Загружаем смену…'}</p>
}
export function Player({course,ticket,check,finish,restart}:{restart?:()=>void;course:Published;ticket?:string;check:(index:number,a:Answer)=>Promise<Result>;finish?:(answers:Answer[])=>void}){
 const [p,set]=useState<Progress>(()=>ticket?sessions()[ticket]?.state||empty():empty())
 const [busy,wait]=useState(false),[error,warn]=useState(''),[scene,show]=useState(!p.working)
 const i=p.i,s=course.steps[i],a=p.answers[i]||{value:'',note:''},review=p.reviews[i]
 function save(patch:Partial<Progress>){
  const next={...p,...patch}
  set(next)
  if(ticket)try{appStorage.setItem(store,JSON.stringify({...sessions(),[ticket]:{title:course.name,version:course.version,state:next}}));changed()}catch{warn('Не удалось сохранить изменения в браузере.')}
 }
 function answer(x:Partial<Answer>){const answers=p.answers.slice();answers[i]={...a,...x};save({answers})}
 const cfg=course.settings||defaults
 function receive(r:Result){
 const answers=p.answers.slice()
 answers[i]=r.accepted?{...a,value:r.accepted.value}:a
 save({answers,reviews:[...p.reviews.slice(0,i),r]})
 }
 const active=!!s&&!scene&&(s.dialogue?.length||0)<=(p.stories?.[i]?.asked.length||0)
 const limits=useStageLimits(cfg,ticket,i,active,busy,review,receive,(s as Stage|undefined)?.why||'')
 const closed=p.reviews.some(x=>x?.closed)
 async function submit(){
  wait(true);warn('')
  try{receive(await limits.check(a,()=>check(i,a)))}catch(e){warn((e as Error).message)}finally{wait(false)}
 }
 const sheet=s?.tool==='sheet'
 const interval=s&&windowFor(s)
 const advice=s?.tool==='memo'?memoAdvice(s,a):''
 const complete=sheet?s.cells?.every((_,j)=>unpack(a.value)[j]?.trim()):!!a.value.trim()
 const exit=ticket&&<a href="#history" className="crumb"><ArrowLeft size={16}/>Мои пробы</a>
 function work(j:number){
  const x=p.answers[j]
  return <details key={j}><summary>{course.steps[j].artifact}{p.reviews[j]?.closed?' · по разбору':''}</summary><b>Исходные данные</b><Prose>{course.steps[j].material.replaceAll(';',' · ')}</Prose><b>Задание</b><Prose>{course.steps[j].task}</Prose>{course.steps[j].tool==='sheet'?<dl>{course.steps[j].cells?.map((cell,k)=><div key={k}><dt>{cell.label}</dt><dd>{unpack(x?.value)[k]}</dd></div>)}</dl>:<p>{x?.value} {course.steps[j].tool==='number'?course.steps[j].unit:/^[\d.,]+$/.test(x?.value||'')?course.steps[j].responseUnit:''}</p>}{x?.note&&<p>{windowFor(course.steps[j])?'В пределах интервала — ':''}{x.note}</p>}<Prose>{p.reviews[j]?.why}</Prose></details>
 }
 const economy=economyCourse(course)
 async function download(){
  wait(true);warn('')
  try{const pdf=await import('./portfolio');if(!economy)await pdf.genericPortfolio(course,p);else await pdf.economyPortfolio(p.name,course,p.answers.map(x=>unpack(x.value)),p.reviews.map(x=>x.why),p.reviews.map(x=>x.ok))}
  catch{warn('Не удалось собрать PDF. Можно распечатать работы.')}finally{wait(false)}
 }
 if(!s)return <section className="explore panel courseEnd">{exit}<h1>{ticket==='demo-analysis'?'Демо завершено':'Смена завершена'}</h1><h3>{p.name} · {course.name}</h3>
 {closed&&<p>Часть этапов пройдена по разбору. Чтобы получить сертификат, начни новую пробу и выполни все шесть работ самостоятельно.</p>}{economy&&!closed&&<><Prose>Ты сравнил две сметы, пересмотрел рекомендацию после изменения объёма и нашёл границу равных расходов.</Prose>
 <div className="outcomes">{[2,4].map((j,n)=><article className="reply" key={j}><b>{n?'360':'600'} коробок</b><p>Поставщик {unpack(p.answers[n?4:3].value)[n?2:0]} · экономия {unpack(p.answers[n?4:3].value)[n?3:1]} ₽</p></article>)}</div>
 <p>При 450 коробках оба предложения стоят по 5 400 ₽.</p>
 {!!p.retries?.length&&<p>После исправления получилось {p.retries.map(j=>course.steps[j].title.toLowerCase()).join(', ')}.</p>}
 </>}
 <h3>Твои работы</h3>{course.steps.map((_,j)=>work(j))}
 <div className="privateReflection">{economy?<EconomyReport {...{p,ticket,save}}/>:ticket?<GenericReport {...{course,p,save,ticket}}/>:<h3>{course.final}</h3>}</div>
 {ticket&&p.reviews.some(x=>x.ok)&&<p className="exportNotice">В PDF попадут имя с пропуска и только самостоятельные работы. Ответы рефлексии в PDF не попадут.</p>}
 <div className="chips">{finish?<Button onClick={()=>finish(p.answers)}>Зафиксировать прогон</Button>:<>{ticket&&<>{p.reviews.some(x=>x.ok)&&<Share ticket={ticket}/>}<Certificate id={ticket}/></>}{p.reviews.some(x=>x.ok)&&<Button disabled={busy} onClick={download}>Скачать портфолио · PDF</Button>}<Button tone="quiet" onClick={()=>window.print()}>Распечатать работы</Button><a onClick={()=>ticket&&nextStep(ticket)} href="#roles">К профессиям</a></>}</div>{error}</section>
 return <CourseRoom key={i} {...{course,ticket,i,scene}} name={p.name} grade={p.grade} stories={p.stories||[]} save={stories=>save({stories})} show={v=>{show(v);save({working:!v})}}>
 <div className="split"><section className="panel"><h2>{s.title}</h2>
 {!(review?.closed||review?.ok)&&<div className="stageLimits"><b>{cfg.level==='advanced'?'Повышенная сложность':'Базовая сложность'}</b>
 {cfg.attempts>0&&<span>Осталось проверок — {Math.max(0,cfg.attempts-limits.used)} из {cfg.attempts}</span>}
 {limits.seconds!==null&&<strong className={limits.seconds<60?'late':''}>{limits.seconds===0&&cfg.mode==='practice'?'Время по плану вышло. Можно продолжать.':(cfg.mode==='practice'?'Ориентир ':'Осталось ')+Math.floor(limits.seconds/60)+':'+String(limits.seconds%60).padStart(2,'0')}</strong>}
 {limits.error?<><span role="alert">{limits.error}</span><Button onClick={limits.retry}>Повторить</Button></>:limits.blocked&&<span>Проверяем время…</span>}</div>}
 <Prose>{s.lesson}</Prose><h3>{s.task}</h3>
 <fieldset disabled={busy||!!review||limits.blocked}>{sheet?<Sheet s={s} value={a.value} marks={review?.marks} onChange={value=>answer({value})}/>:s.tool==='number'||s.responseUnit?<label>Ответ, {s.responseUnit||s.unit}<input inputMode="decimal" maxLength={16} value={a.value} onChange={e=>answer({value:e.target.value})}/></label>:s.tool==='memo'&&!!advice&&!review?<p>Сначала напиши своё решение. Затем сравни его с вариантами.</p>:s.options.map((o,j)=><button type="button" className="option" key={j} aria-pressed={a.value===o} onClick={()=>answer({value:o})}>{o}</button>)}
 {interval&&<label>Попадает ли выбранное время в интервал {interval.from}–{interval.to}?<select required value={a.note} onChange={e=>answer({note:e.target.value})}><option value="">Выбери ответ</option><option>Да</option><option>Нет</option></select></label>}
 {s.tool==='memo'&&<label>Обоснование (обязательно)<small>Приведи факт из задания и объясни свой вывод. Проверяются связь с условиями и расчёт, если он предусмотрен. Формулировку сравни с разбором.</small><textarea required rows={3} maxLength={500} value={a.note} onChange={e=>answer({note:e.target.value})}/>{!review&&advice&&<small role="status">{advice}</small>}</label>}</fieldset>
 {review?<div className="reply" role="status"><b>{review.ok?'Решение принято':review.closed==='time'?'Время вышло':review.closed?'Проверки закончились':'Попробуй ещё раз'}</b><p>{review.ok||review.closed?review.why:review.effect}</p>
 {ticket&&!economy&&s.tool==='memo'&&review.ok&&<EconomyAI memo ticket={ticket} step={i} kind="review"/>}
 {ticket&&economy&&<EconomyAI ticket={ticket} step={i} kind="review"/>}
 {review.ok&&sheet&&<Quiz items={review.quiz||[]} title={s.pulse} pulse={p.pulses?.[i]||{}} onChange={pulse=>{const pulses=p.pulses?.slice()||[];pulses[i]=pulse;save({pulses})}}/>}
 {ticket&&economy&&gap(p,i)&&<EconomyAI key={p.pulses?.[i]?.round||0} ticket={ticket} step={i} kind="quiz"/>}
 {review.closed&&<p>Этап отмечен как пройденный по разбору. Он не войдёт в самостоятельные работы.</p>}
 {review.closed&&!ticket?<Button onClick={restart}>Начать предпросмотр заново</Button>:review.ok||review.closed?<Button onClick={()=>{save({i:i+1,working:false});show(true);window.scrollTo(0,0)}}>{i+1===course.steps.length?'Завершить':'Следующий этап'}</Button>:<Button onClick={()=>save({reviews:p.reviews.slice(0,i),retries:[...new Set([...(p.retries||[]),i])]})}>Исправить</Button>}</div>:
 <Button onClick={submit} disabled={busy||limits.blocked||!complete||!!advice||!!interval&&!a.note}>{s.tool==='interview'?'Задать вопрос':'Проверить решение'}</Button>}{error&&<p role="alert">{error}</p>}</section>
 <aside className="panel"><h3 className="inlineHeading"><BookOpen/>{sheet?'Материалы смены':'Материалы'}</h3>{sheet?<SheetNotes s={s}/>:<Prose>{s.material}</Prose>}<details key={i} open={cfg.level==='basic'}><summary>Подсказка</summary><Prose>{s.hint}</Prose></details>{p.answers.slice(0,i).map((_,j)=>work(j))}<Button tone="quiet" onClick={()=>{show(true);save({working:false})}}>К разговору</Button></aside></div>
 </CourseRoom>
}