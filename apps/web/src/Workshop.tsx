import {Comment} from './AI'
import {useEffect,useRef,useState} from 'react'
import {Button,Modal,Prose} from '@week/ui'
import {ArrowRight,BookOpen,Lightbulb,MessageCircle} from 'lucide-react'
import {content} from './engineering'
import {cardComplete,requests,checks,ready,reference,ruleFor,runRule,traceRule,trial,type Lab,type Work} from './engine'
import {Tools,Plot,describeRule} from './Tools'
import type {Tab} from './Tablet'
import type {Attempt} from './catalog'
import './workshop.css'

export function Protocol({lab}:{lab:Lab}){
 const w=lab.done[4]||lab.current
 const output=runRule(ruleFor(lab),trial)
 const control=runRule(reference(3),trial)
 return <div className="protocol"><b>Протокол второй смены</b>
 <small>Прогноз / правило / контроль</small>
 {trial.map(([id,,,ml],j)=><div key={j} className={output[j]!==control[j]?'different':''}><b>{id} · {ml} мл</b><br/>{w.skipped?'Без прогноза':w.values['f'+j]} / {output[j]} / {control[j]}{output[j]!==control[j]&&<strong> · Проверь правило</strong>}</div>)}</div>
}
function Review({lab,i,w}:{lab:Lab;i:number;w:Work}){
 const d=content[i],rows=w.skipped?[]:checks(i,w,lab)
 return <div className="review-block">
 <h3>{w.skipped?'Разбор наставника':rows.every(r=>r.ok)?'Проверка пройдена':'Что стоит пересмотреть'}</h3>
 {!w.skipped&&<Prose>{rows.every(r=>r.ok)?d.praise:d.feedback}</Prose>}
 {rows.map((r,j)=><div className={'criterion '+(r.ok?'right':'retry')} key={j}>
 <small>{r.ok?'Верно':'Проверь'} · {r.label}</small>
 <div>{r.actual}</div>{!r.ok&&<b>Ориентир · {r.expected}</b>}</div>)}
 {i===3&&!w.skipped&&<Prose>{describeRule(w.values)}</Prose>}
 {i===4&&<><Protocol lab={lab}/><Prose>505 мл входит в норму. 506 мл выше границы на 1 мл. Второе сообщение Н3 не добавляет ещё одну бутылку.</Prose></>}
 {i===5&&!w.skipped&&<Plot points={trial.slice(0,w.values.f0===reference(5).f0?3:4).map(r=>r[3])}/>}
 {(w.values.note||w.values.question)&&!w.requests?.length&&!w.skipped&&<div className="reply"><b>Твой текст · для самопроверки</b><Prose>{w.values.question||w.values.note}</Prose><small>Сравни формулировку с примером. Текст автоматически не оценивается.</small></div>}
 <div className="reply"><b>Пример решения</b><Prose>{d.sample}</Prose></div>
 {w.versions.length>0&&<small>Предыдущих редакций · {w.versions.length}</small>}
 </div>
}
export function Past({lab,i}:{lab:Lab;i:number}){
 const w=lab.done[i]
 return <><Review {...{lab,i,w}}/><Prose>Впечатление · {w.reflection||'Без ответа'}</Prose></>
}
function Quiz({i,w,change,a,lab}:{a:Attempt;lab:Lab;i:number;w:Work;change:(patch:Partial<Work>)=>void}){
 const quiz=content[i].quiz
 const second=w.quiz.round==='2'
 const list=quiz.slice(second?2:0,second?4:2)
 const finished=!!w.quiz.done
 return <details className="mini"><summary>Проверь себя · необязательно</summary>
 {list.map(q=><fieldset key={q.id}><legend>{q.question}</legend>
 {q.options.map(s=><label key={s}><input type="radio" name={q.id} checked={w.quiz[q.id]===s} disabled={finished} onChange={()=>change({quiz:{...w.quiz,[q.id]:s}})}/>{s}</label>)}
 {finished&&<Prose><b>{w.quiz[q.id]===q.correct?'Верно. ':'Ответ · '+q.correct+'. '}</b>{q.why}</Prose>}</fieldset>)}
 {finished&&<Comment a={a} lab={lab} kind="quiz"/>}
 {!finished?<Button disabled={!list.every(q=>w.quiz[q.id])} onClick={()=>change({quiz:{...w.quiz,done:'yes'}})}>Показать ответы</Button>:second?<small>Новых вопросов пока нет.</small>:<Button onClick={()=>change({quiz:{round:'2'}})}>Другие вопросы</Button>}
 </details>
}
type Props={a:Attempt;lab:Lab;change:(patch:Partial<Work>)=>void;finish:()=>void;open:(t:Tab)=>void;back:()=>void}
export function Workshop({a,lab,change,finish,open,back}:Props){
 const i=lab.done.length,d=content[i],w=lab.current
 const [skip,confirm]=useState(false),[hint,help]=useState(0)
 const top=useRef<HTMLHeadingElement>(null)
 useEffect(()=>{window.scrollTo(0,0);top.current?.focus({preventScroll:true})},[w.checked])
 const problem=ready(i,w)
 const from=lab.done[i-1]
 const [letter,materials]=[d.hook,d.sources]
 return <div className="split workshop"><section className="panel">
 <small>ПАРТИЯ № 24 · ЭТАП {i+1} ИЗ 6</small><h1 ref={top} tabIndex={-1}>{d.title}</h1>
 {!w.checked?<><Prose>{d.assignment}</Prose>
 {a.level==='Базовая'&&<div className="reply"><Prose>{d.hint1}</Prose></div>}
 <Tools lab={lab} change={change}/>
 {i===0&&w.values.question&&<div className="reply"><b>{w.requests?.length?'Твоё сообщение Олегу':'Твой прежний вопрос'}</b><Prose>{w.values.question}</Prose>
 {w.requests?.length&&<><b>Олег · Оператор линии</b><Prose>{requests[w.requests.at(-1)!].reply}</Prose></>}</div>}
 <div className="chips">
 {i===0&&<Button tone={w.values.question?'white':'primary'} disabled={!cardComplete(w.values)} onClick={()=>open('team')}><MessageCircle/>{w.values.question?'Уточнить запрос':'Запросить данные у оператора'}</Button>}
 {(i!==0||w.values.question)&&<Button disabled={!!problem} onClick={()=>change({checked:true})}>Сверить с разбором</Button>}
 <Button tone="quiet" onClick={()=>confirm(true)}>Пропустить</Button></div>
 <small role="status">{problem||'Всё заполнено. Можно проверить решение.'}</small></>:<>
 <Review {...{lab,i,w}}/>
 <Comment a={a} lab={lab} kind="review"/>
 {!w.skipped&&<Button tone="white" className="edit-work" onClick={()=>change({checked:false,versions:[...w.versions,w.values]})}>Исправить работу</Button>}
 <Quiz {...{i,w,change,a,lab}}/>
 <fieldset><legend>{d.reflection}</legend>
 <div className="chips">{(i===0?['Искать детали','Формулировать вопрос']:i===3?['Находить ошибку','Строить правило']:['Да','Нет','Пока не знаю']).map(s=><Button key={s} tone={s===w.reflection?'primary':'quiet'} aria-pressed={s===w.reflection} onClick={()=>change({reflection:w.reflection===s?'':s})}>{s}</Button>)}</div>
 <small>Ответ по желанию. После перехода работу можно только просмотреть.</small></fieldset>
 <Button className="advance" tone="lime" onClick={finish}>{i===5?'Завершить стажировку':'К этапу '+(i+2)} <ArrowRight/></Button>
 </>}
 </section>
 <aside className="panel lab-side">
 <h3 className="inlineHeading"><BookOpen/>Материалы смены</h3><Prose>{letter}</Prose>
 {materials.map((s,j)=><div key={j} className="fact">{s}</div>)}
 {i===1&&from&&!from.skipped&&<div className="reply"><b>Твой запрос</b><Prose>{from.values.question}</Prose></div>}
 {i===2&&!from.skipped&&<details open><summary>Твои связи</summary>{['Б','В'].map((b,j)=>{
 const s=from.values['f'+j*2],end=from.values[s==='Д7'?'f1':'f3']
 return <p key={b}>{b} → {s} → {end} {((b==='Б')!==(s==='Д7')||(s==='Д7')!==(end==='К8'))?'· коды расходятся':''}</p>
 })}</details>}
 {i===3&&!from.skipped&&<Prose>В журнале ты отметил для проверки бутылок · {from.values.f6}</Prose>}
 {i===5&&<Protocol lab={lab}/>}
 <div className="chips"><Button tone="white" onClick={()=>help(hint===2?0:hint+1)}><Lightbulb/>{['Подсказка','Подробнее','Скрыть'][hint]}</Button>
 <Button tone="quiet" onClick={()=>open('chat')}><MessageCircle/>Артём</Button></div>
 {hint>0&&<Prose>{hint===1?d.hint1:d.hint2}</Prose>}
 <Button tone="quiet" onClick={back}>К разговору</Button>
 </aside>
 {skip&&<Modal title="Посмотреть разбор?" close={()=>confirm(false)}><Prose>Вместо твоей работы будет отмечен пропуск. Для следующих заданий используем пример наставника.</Prose><Button onClick={()=>confirm(false)}>Остаться</Button><Button tone="quiet" onClick={()=>{confirm(false);change({checked:true,skipped:true})}}>Пропустить с разбором</Button></Modal>}
 </div>
}
export function downloadJSON(lab:Lab,level:string){
  const link=document.createElement('a')
  link.download='shift-24.json'
  link.href=URL.createObjectURL(new Blob([JSON.stringify({role:'Инженер АСУ ТП',batch:24,level,works:lab.done.flatMap((w,i)=>w.skipped?[]:[{title:content[i].title,fields:checks(i,w,lab).map(r=>[r.label,r.actual]),text:w.values.note||w.values.question,values:w.values,
    ...(i===3?{graph:traceRule(w.values)}:{}),
    ...(i===4?{events:trial,actual:runRule(ruleFor(lab),trial),control:runRule(reference(3),trial)}:{}),
    ...(i===5?{unit:'мл',points:trial.slice(0,w.values.f0===reference(5).f0?3:4).map(([eventId,,,ml])=>({eventId,ml}))}:{})}])},null,2)],{type:'application/json'}))
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
 }
