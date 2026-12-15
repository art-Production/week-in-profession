import {useState} from 'react'
import {Button,Prose} from '@week/ui'
import {useAI} from './AI'
import {empty} from './engine'
import {advice,completeReflection,practices,reflection} from './economy'
import type {Progress} from './CoursePlayer'
import {Education} from './Education'
import {nextStep} from './Share'
import './economy.css'
const actions={review:'Объяснить проверку',quiz:'Объяснить ошибку в мини-тесте',summary:'Обсудить итоги',recommend:'Объяснить рекомендацию',study:'Связать с учёбой'}
export function EconomyAI({ticket,step,kind,memo=false}:{memo?:boolean;ticket:string;step:number;kind:keyof typeof actions}){
 const ai=useAI(),[text,set]=useState('')
 if(!ai.available)return null
 return <div className="reply economyAi"><b>Артём · GigaChat</b>{text?<Prose>{text}</Prose>:<>
 {ai.control(memo?'Разрешаю отправить GigaChat мою записку и условия задания. Не указывай личные данные.':kind==='recommend'?'Разрешаю отправить выбранные ответы рефлексии без личной заметки':kind==='quiz'?'Разрешаю отправить разобранный вопрос мини-теста':'Разрешаю отправить результаты проверки без имени и личных заметок')}
 <Button tone="white" disabled={!ai.allow||ai.busy} onClick={()=>ai.ask(kind,{id:ticket,grade:9,level:'Базовая'},{done:[],current:empty(),chats:[]},set,undefined,true,step)}>{memo?'Разобрать аргументы':actions[kind]}</Button></>}</div>
}
export function gap(p:Progress,i:number){
 const pulse=p.pulses?.[i],start=pulse?.round||0
 return pulse?.done?p.reviews[i]?.quiz?.slice(start,start+2).find((q,n)=>pulse.answers?.[n]!==q.key):undefined
}
export function EconomyReport({p,ticket,save}:{p:Progress;ticket?:string;save:(x:Partial<Progress>)=>void}){
 const [editing,edit]=useState(!p.reflection||!!p.reflectionDraft)
 const draft=p.reflectionDraft||p.reflection||[0,0,0,0]
 const rows=practices.map((_,i)=>({own:!!p.reviews[i]?.ok,retry:!!p.retries?.includes(i),quizGap:!!gap(p,i),interest:p.pulses?.[i]?.interest}))
 const own=rows.filter(s=>s.own).length
 const plan=advice(rows,p.reflection)
 const topic=rows[plan.focus].own?plan.focus:rows.findIndex(s=>s.own)
 return <div className="economyReport"><h2>Что получилось</h2>
 <p>{own?'Самостоятельных работ — '+own+' из 6. Открой навык, чтобы посмотреть разбор.':'Пока есть только разборы. Попробуй решить одно задание без образца.'}</p>
 {rows.map((r,i)=><details key={i}><summary>{practices[i][0]} · {!r.own?'По разбору':r.retry?'После исправления':'Самостоятельно'}</summary>
 <p>{r.own?practices[i][1]:'Эту задачу стоит повторить.'}</p>
 {gap(p,i)&&<p>Повтори вопрос «{gap(p,i)?.question}» {gap(p,i)?.why}</p>}
 <small>{practices[i][3]}</small></details>)}
 {ticket&&own>=2&&<EconomyAI ticket={ticket} step={5} kind="summary"/>}
 <section className="reflectionBox"><h2>Как тебе работа экономиста?</h2>
 {plan.likes.length>0&&<p>По ходу смены тебе понравились занятия — {plan.likes.map(i=>'«'+practices[i][0]+'»').join(', ')}.</p>}
 {editing?<>{reflection.map(([question,...options],j)=><fieldset key={j}><legend>{question}</legend><div className="chips">{options.map((t,k)=><button type="button" key={t} className={'btn '+(draft[j]===k+1?'primary':'white')} aria-pressed={draft[j]===k+1} onClick={()=>save({reflectionDraft:draft.map((x,n)=>n===j?k+1:x)})}>{t}</button>)}</div></fieldset>)}
 <label>Для себя · необязательно<textarea value={p.interest} aria-label="Итоговая рефлексия" maxLength={400} onChange={e=>save({interest:e.target.value})}/></label>
 <small>Заметка сохранится вместе с пробой. Она не попадёт в запрос к наставнику, портфолио или публичную карточку.</small>
 <div className="chips"><Button disabled={!completeReflection(draft)} onClick={()=>{save({reflection:draft,reflectionDraft:undefined});edit(false)}}>Обновить рекомендации</Button>
 <Button tone="quiet" onClick={()=>edit(false)}>Отложить</Button></div></>:<>
 {p.reflection&&<p>{p.reflection.map((v,i)=>reflection[i][v]).join(' · ')}</p>}
 <Button tone="white" onClick={()=>edit(true)}>{p.reflectionDraft?'Продолжить рефлексию':p.reflection?'Изменить ответы':'Пройти рефлексию'}</Button></>}
 </section>
 <div key={p.reflection?.join()||'initial'}><h2>Что потренировать</h2><div className="reply"><b>{practices[plan.focus][0]}</b><p>{plan.why} {plan.exercise}</p><small>{practices[plan.focus][3]}</small></div>
 {ticket&&topic>=0&&<EconomyAI ticket={ticket} step={topic} kind="study"/>}
 <h2>Следующая проба</h2><p>{plan.reason}</p>
 <a className="btn primary" href={plan.next[2]} onClick={()=>ticket&&nextStep(ticket)}>{plan.next[0]}</a>
 {ticket&&p.reflection&&own>0&&<EconomyAI ticket={ticket} step={5} kind="recommend"/>}</div>
 <Education role="economy" grade={p.grade||undefined}/></div>
}