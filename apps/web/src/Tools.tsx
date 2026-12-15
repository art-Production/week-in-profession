import {useState} from 'react'
import {Button,Prose} from '@week/ui'
import {ArrowDown,ArrowUp,Play,Trash2} from 'lucide-react'
import {content} from './engineering'
import {blocks,readings,reference,ruleFor,runRule,trial,type Work,type Lab,type Values} from './engine'

export function Diagram({v,set}:{v:Values;set:(v:Values)=>void}){
 const [from,pick]=useState('')
 const groups=[['Б','В'],['Д7','Д9'],['К2','К8']]
 const col=(s:string)=>groups.findIndex(g=>g.includes(s))
 const sources=['Б','Д7','В','Д9']
 function connect(a:string,b:string){
  if(col(a)+1!==col(b)||col(a)<0||col(a)>1)return
  const i=sources.indexOf(a)
  const patch:Values={['f'+i]:b}
  sources.forEach((_,j)=>{if(j!==i&&v['f'+j]===b)patch['f'+j]=''})
  set(patch);pick('')
 }
 return <>
 <Prose>Нажми на узел, затем на соседний справа. Можно перетащить узел или выбрать связи в списке. Каждый вход используется один раз.</Prose>
 <div className="diagram"><svg viewBox="0 0 300 160" preserveAspectRatio="none" aria-hidden="true">{sources.map((s,i)=>{
 const b=v['f'+i];if(!b)return null
 const x=col(s)*100+50,y=groups[col(s)].indexOf(s)*80+40
 return <path key={s} d={'M'+x+' '+y+' C'+(x+58)+' '+y+' '+(x+42)+' '+(groups[col(b)].indexOf(b)*80+40)+' '+(x+100)+' '+(groups[col(b)].indexOf(b)*80+40)} stroke={i<2?'#7745bd':'#16806c'} strokeWidth="3" fill="none"/>
 })}</svg>
 {groups.map((g,i)=><div key={i}>{g.map(n=><button type="button" key={n} draggable={i<2} aria-pressed={from===n}
 onDragStart={e=>{e.dataTransfer.setData('text/plain',n);pick(n)}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();connect(e.dataTransfer.getData('text/plain'),n)}}
 onClick={()=>{if(from&&col(from)+1===i)connect(from,n);else pick(i===2||from===n?'':n)}}>{n}</button>)}</div>)}
 </div>
 <small aria-live="polite">{from?'Выбран узел '+from+'. Укажи цель справа.':'Бутылка → измерение → конец цикла'}</small>
 <div className="link-list">{sources.map((s,i)=><label key={s}>{s} →<select value={v['f'+i]||''} onChange={e=>e.target.value?connect(s,e.target.value):set({['f'+i]:''})}><option value="">Нет связи</option>{groups[col(s)+1].map(n=><option key={n}>{n}</option>)}</select></label>)}</div>
 <Button tone="quiet" onClick={()=>set({f0:'',f1:'',f2:'',f3:''})}><Trash2/>Снять связи</Button></>
}
export function Plot({points}:{points:number[]}){
 return <figure className="plot"><figcaption>Объём после розлива, мл</figcaption>
 <svg viewBox="0 0 350 180" role="img" aria-label="График измерений второй смены">
 <rect x="36" width="302" y="40" height="100" rx="5" fill="#e1f6c2"/>
 {[495,500,505,507].map(x=><g key={x}><text x="4" y={5094-x*10}>{x}</text><path d={'M36 '+(5090-x*10)+'h302'} stroke="#9088a0" strokeDasharray="3 4"/></g>)}
 <polyline fill="none" stroke="#4c2b86" strokeWidth="3" points={points.map((n,j)=>(66+85*j)+','+(5090-n*10)).join(' ')}/>
 {points.map((n,j)=><g key={j}><circle cx={66+85*j} cy={5090-n*10} r="5" fill={n>505?'#b13453':'#4c2b86'}/><text x={57+85*j} y="160">{trial[j][0]}</text></g>)}
 </svg><small>Зелёная полоса · 495–505 мл</small>
 <table className="plot-values"><thead><tr><th>Событие</th>{points.map((_,j)=><th key={j}>{trial[j][0]}</th>)}</tr></thead><tbody><tr><th>Объём, мл</th>{points.map((n,j)=><td key={j}>{n}</td>)}</tr></tbody></table></figure>
}
export function describeRule(v:Values){
 return (v.order||'').split('').map(k=>k==='0'?'Незавершённый цикл → '+v.f0+'. Неизвестная стадия → '+v.unknown:k==='1'?'Повтор → '+v.f1:'Отклонение при объёме '+(v.f2==='Меньше 495'?'<':'≤')+' '+v.low+' или '+(v.f3==='Больше 505'?'>':'≥')+' '+v.high+' мл. Иначе норма.').join(' · ')
}
function Bench({v}:{v:Values}){
 const [ml,set]=useState(495),[phase,stage]=useState('Завершён'),[duplicate,repeat]=useState(false)
 const row=['Т1','Б',phase,ml] as const
 const rows=duplicate?[row,row]:[row]
 const result=runRule(v,rows).at(-1)
 return <div className="bench">
 <h3>Стенд проверки</h3>
 <Prose>Меняй входные данные. Стенд показывает результат твоего правила.</Prose>
 <label>Замер · {ml} мл<input type="range" min="470" max="520" value={ml} onChange={e=>set(+e.target.value)}/></label>
 <div className="chips">{[473,494,495,505,506].map(n=><Button key={n} tone={n===ml?'primary':'white'} onClick={()=>set(n)}>{n}</Button>)}</div>
 <label>Стадия контрольного события<select value={phase} onChange={e=>stage(e.target.value)}><option>Завершён</option><option>Идёт</option><option>Неизвестен</option></select></label>
 <label className="switch"><input type="checkbox" checked={duplicate} onChange={e=>repeat(e.target.checked)}/>Повторная запись</label>
 <output aria-live="polite">Т1 · {ml} мл → {result}</output></div>
}
import {noteAdvice} from './course'
export function Tools({lab,change}:{lab:Lab;change:(patch:Partial<Work>)=>void}){
 const i=lab.done.length,d=content[i],w=lab.current,v=w.values
 function set(patch:Values){change({values:{...v,...patch}})}
 function field(j:number){
  const f=d.fields[j],key='f'+j
  return <label key={j}>{f.label}<select value={v[key]||''} onChange={e=>set({[key]:e.target.value})}><option value="">Выбери вариант</option>
  {f.options.map(x=><option key={x} value={x}>{i===3&&j>=2?x.replace(/495|505/,j===2?v.low||'…':v.high||'…'):x}</option>)}</select></label>
 }
 function text(key:string,label:string){return <label>{label}<textarea value={v[key]||''} rows={3} maxLength={500} onChange={e=>set({[key]:e.target.value})}/></label>}
 if(i===0)return <>{field(0)}{field(1)}{field(2)}</>
 if(i===1)return <Diagram v={v} set={set}/>
 if(i===2)return <>
 {readings.map(([id,b,stage,ml],j)=><div className="lab-row" key={j}><div><b>{id} · Бутылка {b}</b><strong>{ml} мл</strong><small>Цикл · {stage}</small></div>{field(j)}</div>)}
 <label>Сколько разных бутылок требуют проверки?<input type="number" min={0} max={4} value={v.f6??''} onChange={e=>set({f6:e.target.value})}/></label></>
 if(i===3){
  const order=[...(v.order||'201')]
  const swap=(j:number,k:number)=>{[order[j],order[k]]=[order[k],order[j]];set({order:order.join('')})}
  const filled=v.low&&v.high&&v.unknown&&d.fields.every((_,j)=>v['f'+j])
  return <><Prose>Проверки идут сверху вниз до первого решения. Блок объёма всегда завершает обработку. Измени порядок стрелками.</Prose>
  {order.map((k,j)=><div className="rule-block" key={k}><div className="rule-title"><b>{j+1}. {blocks[+k]}</b><Button tone="white" disabled={!j} aria-label={'Выше · '+blocks[+k]} onClick={()=>swap(j,j-1)}><ArrowUp/></Button><Button tone="white" disabled={j===2} aria-label={'Ниже · '+blocks[+k]} onClick={()=>swap(j,j+1)}><ArrowDown/></Button></div>
  {k==='0'?<>{field(0)}<label>Стадия неизвестна<select value={v.unknown||''} onChange={e=>set({unknown:e.target.value})}><option value="">Выбери действие</option><option>Запросить стадию</option><option>Сравнить объём</option></select></label></>:k==='1'?field(1):
  <div className="link-list">{['low','high'].map((key,j)=><div key={key}><label>{j?'Верхняя':'Нижняя'} граница, мл<input type="number" min={1} max={9999} value={v[key]||''} onChange={e=>set({[key]:e.target.value,order:order.join('')})}/></label>{field(j+2)}</div>)}</div>}</div>)}
  {filled&&+v.low>0&&+v.high>+v.low&&<Bench v={v}/>}
  {filled&&<div className="reply"><b>Твоё правило</b><Prose>{describeRule(v)}</Prose><details><summary>Прогон на партии № 24</summary>{runRule(v,readings).map((out,j)=><p key={j}>{readings[j][0]} · {readings[j][3]} мл → {out}</p>)}</details></div>}</>
 }
 if(i===4){
  const rule=ruleFor(lab),out=runRule(rule,trial)
  return <><details className="reply"><summary>{lab.done[3].skipped?'Учебное правило':'Правило из этапа 4'}</summary>{describeRule(rule)}</details>
   {trial.map(([id,b,,ml],j)=><div className="trial" key={j}><div className="lab-row"><div><b>{id} · Бутылка {b}</b><strong>{ml} мл</strong><small>Цикл завершён</small></div>
   {w.ran?<div>Прогноз · {v['f'+j]}<br/><b>Правило · {out[j]}</b></div>:field(j)}</div>
   {w.ran&&<label>Сравни с прогнозом<select value={v['diff'+j]||''} onChange={e=>set({['diff'+j]:e.target.value})}><option value="">Выбери результат</option><option>Совпало</option><option>Есть расхождение</option></select></label>}</div>)}
   {!w.ran?<Button className="run-rule" disabled={!trial.every((_,j)=>v['f'+j])} onClick={()=>change({ran:true})}><Play/>Запустить правило</Button>:<Button tone="quiet" onClick={()=>change({ran:false,values:Object.fromEntries(Object.entries(v).filter(([k])=>k.startsWith('f')))})}>Изменить прогноз</Button>}</>
 }
 return <>{field(0)}{v.f0&&<Plot points={trial.slice(0,v.f0===reference(5).f0?3:4).map(x=>x[3])}/>}
 {d.fields.slice(1).map((_,j)=>field(j+1))}
 {text('note','Твоя записка мастеру. Что заметили, что предполагаешь и как это проверить?')}{v.note&&<small role="status">{noteAdvice(v.note,'датчик сигнал измерение розлив объём журнал проверка '+Object.entries(v).filter(([k])=>k!=='note').map(([,value])=>value).join(' '))||'Сверь наблюдение с протоколом. Отдели гипотезу от факта и предложи способ проверки.'}</small>}</>
}
