import {expertMode} from './apiRoot'
import {appStorage} from './storage'
import {Prose} from '@week/ui'
import {Shared} from './Share'
import {Profile} from './Profile'
import {account,boot,changed} from './sync'
import {Explore} from './Explore'
import {readAttempts,type Attempt} from './catalog'
import {useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {ArrowRight,ArrowUpRight,Bookmark,Clock3,Factory,ChartNoAxesCombined,Workflow,Sparkles,UserRound,MapPin,Play,Check,SlidersHorizontal,PanelsTopLeft} from 'lucide-react'
import {Button,IconButton,Modal} from '@week/ui'
import '@week/ui/style.css'
import './home.css'
import './polish.css'
import {profiles} from './catalog'
import {Guidance} from './Guidance'
import {roles} from './content'

const icons=[Factory,ChartNoAxesCombined,Workflow]
type Screen='how'|'quiz'|'guest'|'task'|'saved'|'choose'|'intro'
const storeKey='week.bookmarks.1'
function restore():number[]{
 try{const a=JSON.parse(appStorage.getItem(storeKey)||'[]');return roles.flatMap((_,i)=>Array.isArray(a)&&a.includes(i)?[i]:[])}catch{return []}
}
function App(){
 const [path,route]=useState(location.hash.slice(1))
 useEffect(()=>{if(path==='test'){history.replaceState(null,'',location.pathname+location.search);route('');set('quiz')}},[path])
 const [attempts,load]=useState(readAttempts)
 const [storageError,report]=useState(false)
 useEffect(()=>{
  function go(){window.scrollTo(0,0);set(null);route(location.hash.slice(1))}
  function sync(){load(readAttempts());save(restore())}
  window.addEventListener('hashchange',go)
  window.addEventListener('storage',sync)
  return ()=>{window.removeEventListener('hashchange',go);window.removeEventListener('storage',sync)}
 },[])
 function saveList(next:Attempt[]){
  load(next)
  try{appStorage.setItem('week.control.v1',JSON.stringify(next));changed();report(false)}
  catch{report(true)}
  return true
 }
 function persist(a:Attempt){return saveList([a,...attempts.filter(t=>t.id!==a.id)])}
 function remove(id:string){saveList(attempts.filter(t=>t.id!==id))}
 const [screen,set]=useState<Screen|null>(null)
 const [saved,save]=useState(restore)
 const [warn,setWarn]=useState(false)
 const [role,select]=useState(0)
 const [result,respond]=useState<number|null>(null)
 const [filter,filterBy]=useState(-1)
 function toggle(i:number){
   const list=saved.includes(i)?saved.filter(v=>v!==i):[...saved,i]
   save(list)
   try{appStorage.setItem(storeKey,JSON.stringify(list));changed()}catch{setWarn(true)}
 }
 function open(i:number){select(i);respond(null);set('task')}
 function quiz(){set('quiz')}
 const r=roles[role]
 const sceneActive=attempts.some(a=>path==='try/'+a.id&&a.stage==='scene')
 const title={how:'Как проходит проба',quiz:'Подбор профессии',guest:'Гостевой режим',task:r.name,saved:'Избранное',choose:'Что тебе ближе?',intro:'Завод напитков'}
 function options(ids:number[]){return ids.map(i=><button className="option" key={i} onClick={()=>{set(null);location.hash='roles/'+profiles[i].slug}}>{roles[i].name}<ArrowRight size={19}/></button>)}
 return <>
 { !sceneActive && <header className="wrap">
  <a className="logo" href="#" aria-label="Неделя в профессии — главная"><span><Play size={24} strokeWidth={3} fill="currentColor"/></span>Неделя<br/>в профессии</a>
  <nav><a href="#" aria-current={!path?"page":undefined}>Главная</a><a href="#roles" aria-current={path.startsWith("roles")?"page":undefined}>Профессии</a><a href="#history">Мои пробы</a><button onClick={()=>set('how')}>Как это работает</button></nav>
  <div className="tools"><IconButton label="Избранное" onClick={()=>set('saved')}><Bookmark/>{saved.length>0&&<b>{saved.length}</b>}</IconButton>
  <a className="btn white studioLink" title="Конструктор стажировок" aria-label="Конструктор стажировок" aria-current={path==='studio'?'page':undefined} href={expertMode||import.meta.env.DEV?'#studio':'/expert/#studio'}><PanelsTopLeft/><span>Конструктор</span></a>
  <Button tone="white" aria-label="Личный кабинет" onClick={()=>location.assign('#profile')}><UserRound/><span>{account?.profile?.name||'Гость'}</span></Button></div>
 {path==="studio"&&<div id="studioMenu"/>}</header>}
 <main className="wrap">
 {storageError&&<Prose role="alert">Хранилище недоступно. Не удалось сохранить изменения. После обновления страницы данные могут измениться.</Prose>}
 {warn&&<Prose role="alert">Избранное доступно только до обновления страницы.</Prose>}
 {path==='profile'?<Profile saved={saved}/>:<Explore {...{path,saved,toggle,open,attempts,persist,remove}}/>}
 {!path&&<>
 {attempts[0]&&<a className="resume" href={'#try/'+attempts[0].id}>{attempts[0].lab?.done.length===6?'Итоги':'Продолжить'} · Инженер АСУ ТП <ArrowRight size={18}/></a>}
 <section className="hero">
  <div className="visual"><img className="mentor" src="./art/mentor.png" alt="Артём, наставник на заводе напитков"/>
   <button className="location" onClick={()=>set('intro')}><MapPin size={18}/> Завод напитков <ArrowUpRight size={17}/></button>
  </div>
  <div className="copy">
   <div className="eyebrow"><Clock3 size={17}/>15–20 минут на задание</div>
   <h1>Попробуй себя<br/>в <span>профессии<svg viewBox="0 0 360 22" preserveAspectRatio="none" aria-hidden="true"><path d="M5 17 Q148 -3 355 12" fill="none" stroke="#b6ed35" strokeWidth="10" strokeLinecap="round"/></svg></span></h1>
   <Prose>Поработай на виртуальном заводе напитков. Решай задачи вместе с наставником и узнай, какая работа тебе по душе.</Prose>
   <div className="actions"><Button onClick={()=>{location.hash='roles'}}>Выбрать профессию <ArrowRight/></Button><Button tone="white" onClick={quiz}><Sparkles/>Помоги выбрать</Button></div>
  </div>
 </section>
 <section id="featured" tabIndex={-1}>
  <div className="sectionTop"><h2>Кем хочешь стать?</h2><Button tone="white" onClick={()=>set('choose')}><SlidersHorizontal/>{filter===-1?'Все направления':roles[filter].tag}</Button></div>

  <div className="cards">{roles.map((item,i)=>{
   const Icon=icons[i],marked=saved.includes(i)
   return (filter===-1||filter===i)&&<article key={i}>
    <div className="cardTop"><div className={'symbol tone'+i}><Icon size={28}/></div><small>{item.tag}</small>
    <IconButton label={(marked?'Убрать из избранного: ':'В избранное: ')+item.name} aria-pressed={marked} onClick={()=>toggle(i)}><Bookmark fill={marked?'currentColor':'none'}/></IconButton></div>
    <h3>{item.name}</h3><Prose>{item.intro}</Prose>
    <a className="try" href={'#roles/'+profiles[i].slug}>О профессии <ArrowUpRight size={19}/></a>
    <button className="quick" onClick={()=>open(i)}>Пробное задание</button>
   </article>
  })}</div>
 </section>
 </>}
 </main>
 {screen&&<Modal variant={screen==="intro"?"cover":"standard"} title={title[screen]} close={()=>set(null)}>
 {screen==='how'&&<><h3>Выбери занятие</h3><Prose>Найди профессию по интересам или пройди короткий тест. В карточке можно посмотреть обычные задачи, условия работы и варианты учёбы.</Prose>
 <h3>Попробуй рабочую задачу</h3><Prose>В полной стажировке тебя ждут шесть этапов одного проекта. Проходи их в своём темпе. Для короткого знакомства выбери демо. Условия и ограничения указаны в карточке.</Prose>
 <h3>Загляни в планшет</h3><Prose>Читай письма коллег, открывай материалы и задавай вопросы наставнику. После проверки увидишь, что получилось и что стоит уточнить.</Prose>
 <h3>Сохрани результат</h3><Prose>Отметь, какие занятия понравились. В итогах можно выбрать следующую пробу и поделиться результатом. Войди в профиль, чтобы продолжить на другом устройстве.</Prose>
 <Button onClick={quiz}>Подобрать профессию</Button></>}

 {screen==='intro'&&<><img className="tour" src="./art/hall.png" alt="Линия розлива"/><Prose>Здесь сок разливают по бутылкам, проверяют объём и отправляют заказы. Тебе предстоит поработать с партией № 24.</Prose><Prose>Инженер проверяет сигналы датчиков, экономист выбирает поставщика упаковки, а системный аналитик выясняет, как вести журнал событий.</Prose><Button onClick={()=>{set(null);location.hash="roles"}}>Профессии на заводе</Button></>}
 {screen==='saved'&&(saved.length?options(saved):<Prose>Нажми на закладку в карточке профессии, чтобы вернуться к ней позже.</Prose>)}
 {screen==='choose'&&[-1,0,1,2].map(i=><button key={i} className="option" onClick={()=>{filterBy(i);set(null)}}>{i===-1?'Все направления':roles[i].tag}{filter===i&&<Check/>}</button>)}
 {screen==='quiz'&&<Guidance close={()=>set(null)}/>}
 {screen==='task'&&<><small>Пробное задание · Партия № 24</small><Prose>{r.task}</Prose>
 {result===null?r.choices.map((a,i)=><button className="option" key={i} onClick={()=>respond(i)}>{a}</button>):<div role="status"><Prose><b>{result===r.answer?'Верно!':'Давай разберёмся.'}</b> {r.why}</Prose><Button onClick={()=>set(null)}>К профессиям</Button><Button tone="quiet" onClick={()=>respond(null)}>Ещё раз</Button></div>}</>}
 </Modal>}
 </>
}
const root=createRoot(document.getElementById('root')!)
const shared=()=>location.hash.startsWith('#shared/')
window.addEventListener('hashchange',e=>{if(shared()||new URL(e.oldURL).hash.startsWith('#shared/'))location.reload()})
if(shared())root.render(<Shared token={location.hash.slice(8)}/>)
else void boot().then(()=>root.render(<App/>))
