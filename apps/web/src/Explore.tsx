import {Overview} from './Overview'
import {Prose} from '@week/ui'
import {useState,useEffect} from 'react'
import {ArrowRight,ArrowLeft,Bookmark,Clock3,MonitorSmartphone,Search,Factory,ChartNoAxesCombined,Workflow} from 'lucide-react'
import {Button,IconButton} from '@week/ui'
import {profiles,findRoles,steps,type Attempt} from './catalog'
import {Studio} from './Studio'
import {useCatalog,CourseCard,Resume} from './CoursePlayer'
import {Journey} from './Journey'
import './explore.css'

const icons=[Factory,ChartNoAxesCombined,Workflow]
type Props={path:string;saved:number[];toggle:(i:number)=>void;open:(i:number)=>void;attempts:Attempt[];remove:(id:string)=>void;persist:(a:Attempt)=>boolean}
export function Explore({path,saved,toggle,open,attempts,persist,remove}:Props){
 const [query,search]=useState('')
 const [areas,filter]=useState<string[]>([])
 const [activity,select]=useState('')
 const [device,change]=useState('')
 const [limit,more]=useState(20)

 const [last,remember]=useState({slug:'',y:0})
 const {rows,error:catalogError,loading}=useCatalog(path)
 const economy=rows.find(r=>r.name==='Экономист'&&r.area==='Финансы')
 const custom=rows.filter(r=>r!==economy&&(!areas.length||areas.includes(r.area))&&(!activity||activity===r.activity)&&[r.name,r.activity,r.area].some(t=>t.toLowerCase().includes(query.trim().toLowerCase())))
 const found=findRoles(query,areas,activity,device)
 const role=profiles.find(p=>path==='roles/'+p.slug)
 const active=attempts[0]
 useEffect(()=>{
  if(path==='roles'&&last.slug){
   document.getElementById(last.slug)?.focus({preventScroll:true})
   window.scrollTo(0,last.y)
  }
 },[path])
 useEffect(()=>more(20),[query,areas,activity,device])
 const bookmark=(i:number)=><IconButton label={(saved.includes(i)?'Убрать из избранного: ':'В избранное: ')+profiles[i].name} onClick={()=>toggle(i)} aria-pressed={saved.includes(i)}><Bookmark fill={saved.includes(i)?'currentColor':'none'}/></IconButton>
 const reset=()=>{search('');filter([]);select('');change('')}
 if((path==='roles/economy'||path.startsWith('course/'))&&loading)return <p role="status">Загружаем стажировку…</p>
 if(path==='roles/economy'&&economy)return <CourseCard row={economy} bookmark={bookmark(1)}/>
 if(path==='studio')return <Studio/>
 if(path==='demo/analysis')return <Resume key={path} ticket="demo-analysis"/>
 if(path.startsWith('run/'))return <Resume key={path} ticket={path.slice(4)}/>
 if(path.startsWith('course/')){
  const row=rows.find(r=>r.id===path.slice(7))
  return row?<CourseCard row={row} bookmark={row.id===economy?.id?bookmark(1):undefined}/>:<a href="#roles">К каталогу профессий</a>
 }
 if(path.startsWith('try/')||path==='history')return <Journey key={path} {...{path,attempts,persist,remove}}/>
 if(!path)return null
 return <div className="explore">
 {role&&<a href="#roles" className="crumb"><ArrowLeft size={17}/>К каталогу</a>}
 {path==='roles'?<>
 <div className="page-title catalog-title"><h1>Каталог профессий</h1></div>

 <div className="filters">
 <label className="query"><Search size={20}/><input aria-label="Поиск профессии" type="search" maxLength={100} placeholder="Профессия или занятие" value={query} onChange={e=>search(e.target.value)}/></label>
 <select aria-label="Занятие" value={activity} onChange={e=>select(e.target.value)}><option value="">Все занятия</option>{[...new Set([...profiles.map(p=>p.activity),...rows.map(r=>r.activity)])].map(t=><option key={t}>{t}</option>)}</select>
 <select aria-label="Устройство" value={device} onChange={e=>change(e.target.value)}><option value="">Любое устройство</option><option value="phone">Только телефон</option><option value="pc">Компьютер</option></select>
 </div>
 <div className="chips">{[...new Set([...profiles.map(p=>p.tag),...rows.map(r=>r.area)])].map(tag=><Button key={tag} tone={areas.includes(tag)?'primary':'white'} aria-pressed={areas.includes(tag)} onClick={()=>filter(areas.includes(tag)?areas.filter(t=>t!==tag):[...areas,tag])}>{tag}</Button>)}<Button tone="quiet" onClick={reset}>Сбросить</Button></div>
 <Prose role="status">Найдено профессий · {found.length+custom.length}</Prose>{catalogError&&<Prose>Дополнительные стажировки временно недоступны.</Prose>}
 <div className="cards">{custom.map(r=><article key={r.id}><div className="cardTop"><div className="symbol tone1"><Workflow/></div><small>Стажировка · 6 этапов</small></div><h3>{r.name}</h3><Prose>{r.brief}</Prose><small>{r.area} · {r.activity}</small><a className="try" href={'#course/'+r.id}>О стажировке <ArrowRight/></a></article>)}{found.slice(0,limit).map(p=>{const Icon=icons[p.id];return <article key={p.slug}>
 <div className="cardTop"><div className={'symbol tone'+p.id}><Icon/></div><small>{p.id===1&&economy?'Стажировка · 6 этапов':p.mode}</small>{bookmark(p.id)}</div>
 <h3>{p.name}</h3><Prose>{p.id===1&&economy?economy.brief:p.intro}</Prose>
 <small>{p.id===1&&economy?'15–20 минут на этап':p.time} · {p.device}</small>
 <a href={'#roles/'+p.slug} className="try" id={p.slug} onClick={()=>remember({slug:p.slug,y:window.scrollY})}>О профессии <ArrowRight size={18}/></a>
 </article>})}</div>
 {!found.length&&!custom.length&&<div className="panel"><h3>Ничего не нашли</h3><Prose>Сократи запрос или выбери другие фильтры.</Prose><Button onClick={reset}>Сбросить фильтры</Button></div>}
 {found.length>limit&&<Button onClick={()=>more(limit+20)}>Показать ещё</Button>}
 </>:role?<div className="split">
 <section className={'profile tone'+role.id}>
 <div className="page-title"><b>{role.mode}</b>{bookmark(role.id)}</div>
 <h1>{role.name}</h1><Prose className="lead">{role.story}</Prose>
 <div className="facts"><span><Clock3/>{role.time}</span><span><MonitorSmartphone/>{role.device}</span></div>
 <h3>Что получится</h3><Prose>{role.outcome}</Prose>
 {role.id===0?<><Prose>Шесть заданий по 15–20 минут. На компьютере удобнее строить схемы, на телефоне можно работать через списки.</Prose>
 <div className="chips">{active&&<a className="btn primary" href={'#try/'+active.id}>{active.lab?.done.length===6?'Итоги':'Продолжить'}</a>}<a className={'btn '+(active?'white':'primary')} href="#try/new">{active?'Новая попытка':'Начать стажировку'} <ArrowRight size={19}/></a></div>
 <small>Войди в профиль, чтобы продолжить пробу на другом устройстве.</small></>:<>
 <Prose>Пробный фрагмент без регистрации, зачёта и сертификата.</Prose>
 <Button onClick={()=>role.id===1?open(1):location.assign('#demo/analysis')}>{role.id===1?'Сравнить тарифы':'Начать интервью'}<ArrowRight/></Button></>}
 </section>
 <aside className="panel"><img className="tour" src="./art/hall.png" alt="Цех розлива"/><h3>{role.id===0?'Маршрут стажировки':role.tool}</h3>
 {role.id===0?<ol className="steps">{steps.map((s,i)=><li key={s}>{s}{active?.lab?.done[i]&&<small>{active.lab.done[i].skipped?'Пропущен':'Завершён'}</small>}</li>)}</ol>:<Prose>{role.intro}</Prose>}
 </aside></div>:<h2>Такой страницы нет</h2>}
 {role&&<Overview id={role.id}/>}
 </div>
}
