import {appStorage} from './storage'
import {useEffect,useState} from 'react'
import {Button} from '@week/ui'
import {Award,BookOpen,CheckCircle2,LockKeyhole,Footprints,Compass,Medal,MessagesSquare} from 'lucide-react'
import {account,status,access,flush,resolveVersion} from './sync'
import {readAttempts,profiles} from './catalog'
import {roles} from './content'
import {Share} from './Share'
import {sessions} from './CoursePlayer'
function useSync(){
 const [,set]=useState(0)
 useEffect(()=>{const update=()=>set(n=>n+1);window.addEventListener('week-sync',update);return ()=>window.removeEventListener('week-sync',update)},[])
}
export function Certificate({id}:{id:string}){
 useSync()
 const [error,warn]=useState(false)
 const a=account?.awards.find(x=>x.ticket===id)
 if(!a)return null
 return <><Button tone="white" onClick={async()=>{try{await (await import('./portfolio')).certificate(a)}catch{warn(true)}}}><Award/>Сертификат · PDF</Button>{error&&<p>Не удалось создать сертификат. Повтори загрузку.</p>}</>
}
export function Profile({saved}:{saved:number[]}){
 useSync()
 const [reg,set]=useState(false),[error,warn]=useState(''),[busy,wait]=useState(false)
 const user=account?.profile
 async function run(fn:()=>Promise<void>){wait(true);warn('');try{await fn()}catch(e){warn((e as Error).message)}finally{wait(false)}}
 const list=[...readAttempts().map(a=>({id:a.id,role:roles[0].name,n:a.lab?.done.length||0,total:6,link:'#try/'+a.id,own:a.lab?.done.filter(w=>!w.skipped).length||0})),...Object.entries(sessions()).map(([id,t])=>({id,role:t.title,n:t.state.i,total:id==='demo-analysis'?1:6,link:id==='demo-analysis'?'#demo/analysis':'#run/'+id,own:t.state.reviews.slice(0,t.state.i).filter(r=>r?.ok).length}))]
 const count=new Set(list.map(x=>x.role)).size
 const badges=[['Первый шаг','Выполнить одно задание',list.some(x=>x.own>0)],['Исследователь','Попробовать две профессии',count>=2],['Полная смена','Выполнить шесть заданий одной пробы',list.some(x=>x.own===6)],['Интервьюер','Составить протокол с Верой',list.some(x=>x.total===1&&x.n===1)]] as const
 return <div className="explore"><h1>{user?user.name:'Личный кабинет'}</h1>
 <div className="split"><section className="panel"><h2>Коллекция профессий · {count}</h2>
 {!list.length&&<p>Выбери профессию и начни первую смену.</p>}
 {list.map(t=><div key={t.id} className="reply profileAttempt"><a className="history" href={t.link}><b>{t.role}</b><span>{t.total===1?'Демо · ':''}{t.n===t.total?'Итоги':t.n+' из '+t.total}</span></a>{t.n<t.total&&<progress aria-label={t.role} value={t.n} max={t.total}/>}<div className="chips"><Certificate id={t.id}/>{t.n===t.total&&t.own>0&&<Share ticket={t.id}/>}</div></div>)}
 <div className="chips"><a className="btn primary" href="#roles">В каталог</a><a href="#history">Мои пробы</a><a href="#test">Подбор профессии</a></div>
 <h2>Достижения</h2><div className="trophies">{badges.map(([title,text,ok],i)=>{
 const Icon=[Footprints,Compass,Medal,MessagesSquare][i]
 return <button type="button" className={ok?'earned':''} key={title} aria-describedby={'hint-'+i}>
 <span><Icon size={28}/>{ok?<CheckCircle2 size={18}/>:<LockKeyhole size={18}/>}</span><b>{title}</b>
 <small>{ok?'Получено':'Закрыто'}</small><span role="tooltip" id={'hint-'+i}>{text}</span></button>
 })}</div>
 <h3>Избранное</h3>{saved.length?saved.map(i=><p key={i}><a href={'#roles/'+profiles[i].slug}><BookOpen size={16}/> {roles[i].name}</a></p>):'Нажми на закладку в каталоге.'}</section>
 <section className="panel"><h2>{user?'Мой профиль':reg?'Регистрация':'Вход'}</h2>
 {user?<><p>@{user.login} · {user.grade} класс</p><Button disabled={busy} onClick={()=>run(()=>access('logout',{},false))}>Выйти</Button></>:<form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void run(()=>access(reg?'register':'login',Object.fromEntries(f),f.has('transfer')))}}><p>Войди, чтобы продолжить с другого устройства.</p>{list.some(t=>t.n===t.total)&&<small>При входе гостевые ссылки закроются. Для перенесённых проб можно создать новые.</small>}
 {reg&&<><label>Имя или псевдоним<input name="name" required maxLength={24}/></label><label>Класс<select name="grade" defaultValue="9">{[8,9,10,11].map(v=><option key={v}>{v}</option>)}</select></label></>}
 <label>Логин<input name="login" autoComplete="username" required minLength={3} maxLength={30}/></label>
 <label>Пароль<input name="password" autoComplete={reg?'new-password':'current-password'} type="password" required minLength={8} maxLength={128} placeholder="От 8 символов"/></label>
 {!!(list.length||saved.length||appStorage.getItem('week.survey.1'))&&<label className="transfer"><input type="checkbox" name="transfer" defaultChecked/><span>Перенести пробы, тест и избранное. При совпадении останется версия профиля.</span></label>}
 <div className="chips"><Button disabled={busy} type="submit">{reg?'Создать профиль':'Войти'}</Button><button className="btn quiet" type="button" onClick={()=>set(!reg)}>{reg?'Уже есть профиль':'Регистрация'}</button></div></form>}
 {status!=='Сохранено на сервере'&&<p role="status">{status}</p>}{status.includes('версии')||status.includes('Версии')||status.includes('вкладке')?<><Button onClick={()=>run(()=>resolveVersion(false))}>Загрузить с сервера</Button><Button tone="quiet" onClick={()=>{if(confirm('Заменить серверную копию данными этого устройства?'))void run(()=>resolveVersion(true))}}>Оставить локальную</Button></>:status.startsWith('Сохранено локально')?<Button tone="quiet" disabled={busy} onClick={()=>run(flush)}>Повторить сохранение</Button>:null}
 {error&&<p role="alert">{error}</p>}</section></div></div>
}