import {Education} from './Education'
import {Share,nextStep} from './Share'
import {Certificate} from './Profile'
import {Comment} from './AI'
import {useState,useRef} from 'react'
import {Button,Prose} from '@week/ui'
import {ArrowLeft,ArrowRight,Download,CheckCircle2} from 'lucide-react'
import type {Lab} from './engine'
import type {Attempt} from './catalog'
import {content} from './engineering'
import {Past,downloadJSON} from './Workshop'
import {plan,report,prompts,complete} from './results'
import './summary.css'

export function Summary({a,lab,update}:{a:Attempt;lab:Lab;update:(p:Partial<Attempt>)=>boolean}){
 const rows=report(lab),own=rows.filter(x=>!x.skipped)
 const [editing,edit]=useState(!a.final||!!a.draft)
 const [busy,setBusy]=useState(false),[error,setError]=useState(false)
 const dest=useRef<HTMLElement>(null)
 const draft=a.draft||a.final||{answers:[0,0,0,0],note:''}
 const route=plan(lab,a.grade,a.final)
 const impressions=lab.done.filter(w=>w.reflection)
 function finish(save:boolean){
  if(save&&(!complete(draft)||!update({final:draft,draft:undefined})))return
  edit(false)
  requestAnimationFrame(()=>dest.current?.focus())
 }
 async function download(){
  setBusy(true);setError(false)
  try{await (await import('./portfolio')).portfolio(a,lab)}
  catch{setError(true)}finally{setBusy(false)}
 }
 return <div className="explore workshop results">
 <a href="#history" className="crumb"><ArrowLeft size={17}/>Мои пробы</a>
 <section className="panel resultHero">
 <small>ИНЖЕНЕР АСУ ТП · ПАРТИЯ № 24</small>
 <h1>Смена завершена</h1>
 <Prose>{a.name} · Самостоятельных работ — {own.length} из 6. Пропущено — {6-own.length}.</Prose>
 <div className="chips"><a href="#review" className="btn lime" onClick={e=>{e.preventDefault();document.getElementById('review')?.focus()}}>К итогам <ArrowRight/></a>
 <Certificate id={a.id}/>{!!own.length&&<Button tone="white" disabled={busy} onClick={download}><Download/>{busy?'Собираем PDF…':'Скачать портфолио · PDF'}</Button>}</div>
 <p role="status">{error?'Не удалось собрать PDF. Проверь подключение и повтори загрузку.':own.length?'В PDF войдут имя с пропуска, решения и разбор. Личные впечатления в PDF не попадут.':'В портфолио попадают только собственные работы. Начни новую смену, чтобы собрать их.'}</p>
 </section>
 <section className="panel" tabIndex={-1} id="review"><h2>Разбор смены</h2>{!!own.length&&<Comment a={a} lab={lab} kind="summary"/>}
 {rows.map((r,i)=><details className="mini" key={i}><summary>{i+1}. {r.title} · {r.skipped?'Пропущено':r.miss?'Есть что уточнить':r.fixed?'Исправлено':'Готово'}</summary>
 <Past lab={lab} i={i}/></details>)}
 {!!own.length&&<div className="exportRow"><Share ticket={a.id}/><Button tone="quiet" onClick={()=>downloadJSON(lab,a.level)}>Скачать работы · JSON</Button></div>}
 </section>
 {!!own.length&&<div className="outcomes">{[false,true].map(gap=>{
 const list=own.filter(x=>gap?x.miss||x.quiz:!x.miss)
 return <section className="panel" key={String(gap)}><h2>{gap?'Что потренировать':'Что получилось'}</h2>
 {!list.length&&<p>{gap?'Во всех проверенных полях решения совпали с образцом. Попробуй придумать свой случай.':'Открой разбор выше. В нём отмечены верные шаги внутри каждой работы.'}</p>}
 {list.map(r=><div key={r.skill}><h3>{r.skill}</h3>
 <p>{gap?r.miss?r.evidence+' '+r.practice:'':r.evidence}</p>
 {gap&&r.quiz&&<p>Из мини-теста · {r.quiz}</p>}
 {!gap&&r.fixed&&<b><CheckCircle2 size={16}/> Получилось после правки</b>}</div>)}</section>
 })}</div>}
 <section className="panel"><h2>Как тебе эта работа?</h2>
 {impressions.length>0&&<details><summary>Твои впечатления по ходу смены</summary>{lab.done.map((w,i)=>w.reflection&&<p key={i}>{content[i].reflection} <b>{w.reflection}</b></p>)}</details>}
 {editing?<form onSubmit={e=>{e.preventDefault();finish(true)}}>
 <p>Выбери по одному ответу. Здесь нет правильных вариантов. Черновик сохраняется автоматически.</p>
 {prompts.map(([title,...opts],i)=><fieldset key={title}><legend>{title}</legend><div className="chips">{opts.map((t,j)=><Button type="button" key={t} aria-pressed={draft.answers[i]===j+1} tone={draft.answers[i]===j+1?'primary':'quiet'} onClick={()=>update({draft:{...draft,answers:draft.answers.map((v,k)=>k===i?j+1:v)}})}>{t}</Button>)}</div></fieldset>)}
 <label>Что хочется запомнить? По желанию<textarea rows={3} maxLength={400} value={draft.note} onChange={e=>update({draft:{...draft,note:e.target.value}})}/></label>
 <div className="chips"><Button type="submit" disabled={!complete(draft)}>Получить рекомендации</Button><Button type="button" tone="quiet" onClick={()=>finish(false)}>Отложить</Button></div></form>:
 <>{a.final&&<><p>{a.final.answers.map((v,i)=>prompts[i][v]).join(' · ')}</p><p>{a.final.note}</p></>}
 <Button tone="quiet" onClick={()=>edit(true)}>{a.draft?'Продолжить рефлексию':a.final?'Изменить ответы':'Пройти рефлексию'}</Button></>}
 </section>
 <section className="panel" tabIndex={-1} ref={dest}><small>{a.final?'ПО ОТВЕТАМ И РАБОТАМ':'ПО ИТОГАМ СМЕНЫ'}</small><h2>Куда двигаться дальше</h2>
 <Prose>{route.reason}</Prose>{!!own.length&&a.final&&<Comment key={a.final.answers.join()} a={a} lab={lab} kind="recommend"/>}<div className="reply"><b>Попробуй на практике</b><Prose>{route.exercise}</Prose></div>
 <h3>Что изучать</h3><Prose>{route.school}</Prose><Education role={route.next[2]==='#roles/analysis'?'analysis':route.next[2]==='#roles/economy'?'economy':'control'} grade={a.grade}/>{own.some(x=>!x.miss)&&<Comment a={a} lab={lab} kind="study"/>}
 <h3>Следующая проба</h3><Prose>{route.next[1]}</Prose>
 <div className="chips"><a className="btn primary" href={route.next[2]} onClick={()=>nextStep(a.id)}>{route.next[0]} <ArrowRight/></a><a className="btn quiet" href="#roles">К профессиям</a></div>
 </section></div>
}