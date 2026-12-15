import {useState} from 'react'
import {Button,Prose} from '@week/ui'
import {CheckCircle2,RotateCcw} from 'lucide-react'
import type {Stage,PublicStage,QuizItem,Cell} from './course'
export type Pulse={round?:number;answers?:string[];done?:boolean;interest?:string}
export function unpack(value:string){
 try{const x=JSON.parse(value);return Array.isArray(x)?x as string[]:[]}catch{return []}
}
export function EditorFields({s,update}:{s:Stage;update:(x:Partial<Stage>)=>void}){
 const cells=s.cells||[],quiz=s.quiz||[]
 function replace(i:number,f:Partial<Cell>){update({cells:cells.map((c,j)=>i===j?{...c,...f}:c)})}
 function edit(i:number,f:Partial<QuizItem>){update({quiz:quiz.map((q,j)=>i===j?{...q,...f}:q)})}
 return <><h3>Поля рабочей таблицы</h3>
 <small>Пустой список вариантов оставляет числовое поле. Варианты разделяются знаком /.</small>
 {cells.map((c,i)=><details key={i}><summary>{i+1}. {c.label||'Новое поле'}</summary>
 <label>Подпись<input maxLength={150} value={c.label} onChange={e=>replace(i,{label:e.target.value})}/></label>
 <label>Варианты ответа<input value={c.choices.join('/')} onChange={e=>replace(i,{choices:e.target.value?e.target.value.split('/'):[]})}/></label>
 <label>Эталон<input maxLength={100} value={c.key} onChange={e=>replace(i,{key:e.target.value})}/></label>
 <Button tone="quiet" onClick={()=>update({cells:cells.filter((_,j)=>i!==j)})}>Убрать поле</Button></details>)}
 <Button tone="white" disabled={cells.length>=12} onClick={()=>update({cells:[...cells,{label:'',key:'',choices:[]}]})}>Добавить поле</Button>
 <label>Рефлексия этапа<input value={s.pulse||''} onChange={e=>update({pulse:e.target.value})}/></label>
 <h3>Самопроверка</h3>{quiz.map((q,i)=><details key={i}><summary>{q.question||'Вопрос'}</summary>
 <label>Вопрос<input value={q.question} onChange={e=>edit(i,{question:e.target.value})}/></label>
 {q.choices.map((v,j)=><label key={j}>Вариант {j+1}<input maxLength={100} value={v} onChange={e=>edit(i,{choices:q.choices.map((t,k)=>j===k?e.target.value:t)})}/></label>)}
 <label>Верный ответ<select value={q.key} onChange={e=>edit(i,{key:e.target.value})}><option value="">Выбери вариант</option>{q.choices.map((v,j)=><option key={j}>{v}</option>)}</select></label>
 <label>Объяснение<input value={q.why} onChange={e=>edit(i,{why:e.target.value})}/></label>
 <Button tone="quiet" onClick={()=>update({quiz:quiz.filter((_,j)=>i!==j)})}>Удалить вопрос</Button></details>)}
 <Button tone="white" disabled={quiz.length>=4} onClick={()=>update({quiz:[...quiz,{question:'',choices:['',''],key:'',why:''}]})}>Добавить вопрос</Button></>
}
function Calculator(){
 const [x,setX]=useState(''),[y,setY]=useState(''),[op,setOp]=useState('×')
 const a=Number(x.replace(',','.')),b=Number(y.replace(',','.'))
 const result=op==='×'?a*b:op==='+'?a+b:op==='−'?a-b:a/b
 return <details className="calc"><summary>Калькулятор</summary>
 <div><input inputMode="decimal" aria-label="Первое число" value={x} onChange={e=>setX(e.target.value)}/>
 <select aria-label="Операция" value={op} onChange={e=>setOp(e.target.value)}>{['×','+','−','÷'].map(v=><option key={v}>{v}</option>)}</select>
 <input inputMode="decimal" aria-label="Второе число" value={y} onChange={e=>setY(e.target.value)}/></div>
 <output>{!x||!y?'Введи два числа':Number.isFinite(result)?'= '+Number(result.toFixed(5)).toLocaleString('ru',{maximumFractionDigits:5}):'Проверь числа'}</output>
 <Button tone="quiet" onClick={()=>{setX('');setY('')}}>Очистить</Button></details>
}
export function Sheet({s,value,onChange,marks}:{s:PublicStage;value:string;onChange:(v:string)=>void;marks?:boolean[]}){
 const values=unpack(value)
 return <div className="worksheet"><b>{s.artifact}</b>{s.cells?.map((cell,i)=>{
  const attrs={value:values[i]||'',onChange:(e:{target:{value:string}})=>onChange(JSON.stringify(s.cells!.map((_,j)=>i===j?e.target.value:values[j]||'')))}
  return <label key={i}><span>{cell.label}{marks&&<small className={marks[i]?'cellRight':'cellWrong'}>{marks[i]?<><CheckCircle2 size={15}/> Верно</>:<><RotateCcw size={15}/> Проверь</>}</small>}</span>{cell.choices.length?<select {...attrs}><option value="">Выбери вариант</option>{cell.choices.map(v=><option key={v}>{v}</option>)}</select>:<input inputMode="decimal" maxLength={16} placeholder="Введи число" {...attrs}/>}</label>
 })}</div>
}
export function SheetNotes({s}:{s:PublicStage}){
 return <>{s.material.split(';').map((line,i)=><p key={i}>{line.trim()}</p>)}<Calculator/></>
}
export function Quiz({items,pulse,onChange,title}:{items:QuizItem[];pulse:Pulse;onChange:(p:Pulse)=>void;title?:string}){
 const start=pulse.round||0,qs=items.slice(start,start+2)
 const answers=pulse.answers||[]
 return <div className="pulse">{qs.length>0&&<details><summary>Проверь себя · по желанию</summary>
 {qs.map((q,j)=><fieldset key={q.question} disabled={pulse.done}><legend>{q.question}</legend>
 {q.choices.map(v=><button type="button" className="option" aria-pressed={answers[j]===v} key={v} onClick={()=>onChange({...pulse,answers:qs.map((_,k)=>k===j?v:answers[k]||'')})}>{v}</button>)}
 {pulse.done&&<Prose>{answers[j]===q.key?'Верно. ':'Ответ — '+q.key+'. '}{q.why}</Prose>}</fieldset>)}
 {!pulse.done?<Button disabled={!qs.every((q,i)=>q.choices.includes(answers[i]))} onClick={()=>onChange({...pulse,done:true})}>Показать ответы</Button>:items.length>start+2&&<Button onClick={()=>onChange({interest:pulse.interest,round:start+2})}>Другие вопросы</Button>}</details>}
 {title&&<><h3>{title}</h3><div className="chips">{['Да','Нет','Пока не знаю'].map(v=><Button tone={pulse.interest===v?'primary':'white'} aria-pressed={pulse.interest===v} key={v} onClick={()=>onChange({...pulse,interest:v})}>{v}</Button>)}</div></>}</div>
}