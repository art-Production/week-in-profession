import {useState} from 'react'
import {Button} from '@week/ui'
import {ChartNoAxesCombined,RefreshCw,Download} from 'lucide-react'
import {api} from './CoursePlayer'
const fields=['reached','finished','own','failed','fixed','skipped'] as const
const labels=['Начали','Завершили','Сами','С ошибкой','Исправили','Пропустили']
type Step=Record<typeof fields[number],number>&{title:string}
type Group={id:string;name:string;version:number;demo:boolean;started:number;worked:number;completed:number;reflected:number;next:number;meaningful:number;mature:number;steps:Step[]}
type Data={groups:Group[];undated:number}
const percent=(n:number,d:number)=>d?Math.round(n*100/d)+'%':'—'
function csv(groups:Group[]){
 const rows=[['Профессия','Версия','Стартов','Завершено','Самостоятельная работа','Рефлексия','Следующий шаг','Все три действия','Этап',...labels],...groups.flatMap(g=>g.steps.map(s=>[g.name,g.version,g.started,g.completed,g.worked,g.reflected,g.next,g.meaningful,s.title,...fields.map(k=>s[k])]))]
 const text=rows.map(r=>r.map(x=>'"'+String(x).replace(/^([\s]*[=+@-])/,"'$1").replaceAll('"','""')+'"').join(';')).join('\r\n')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+text],{type:'text/csv;charset=utf-8'}));a.download='week-statistics.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
export function Statistics({role,secret}:{role:string;secret:string}){
 const [open,show]=useState(false),[busy,wait]=useState(false),[error,warn]=useState(''),[data,set]=useState<Data>()
 const [f,filter]=useState({from:'',to:'',device:'',live:true}),[group,choose]=useState('')
 function change(x:Partial<typeof f>){filter({...f,...x});set(undefined);warn('')}
 async function refresh(){
 if(f.to&&f.from>f.to){warn('Начало периода должно быть раньше конца или совпадать с ним.');return}
 wait(true);warn('');set(undefined)
 try{set(await api<Data>({op:'statistics',role,...f},secret));choose('')}catch(e){warn((e as Error).message)}finally{wait(false)}
 }
 const groups=data?.groups.filter(g=>!group||g.id===group)||[]
 const sum=(k:'started'|'worked'|'completed'|'meaningful'|'mature')=>groups.reduce((n,g)=>n+g[k],0)
 const total=sum('started')
 return <><div className="page-title statsTitle"><h1>Конструктор стажировок</h1>
 <Button tone="white" aria-expanded={open} onClick={()=>{show(!open);if(!open)void refresh()}}><ChartNoAxesCombined/>Статистика стажировок</Button></div>
 {open&&<section className="panel stats"><h2>Как проходят пробы</h2><p>Одна попытка учитывается один раз. Предпросмотры исключены. Даты старта указаны по Екатеринбургу.</p>
 <fieldset disabled={busy}><label>С<input type="date" value={f.from} onChange={e=>change({from:e.target.value})}/></label>
 <label>По<input type="date" value={f.to} onChange={e=>change({to:e.target.value})}/></label>
 <label>Экран на старте<select value={f.device} onChange={e=>change({device:e.target.value})}><option value="">Все размеры</option><option value="phone">До 599 px</option><option value="tablet">600–999 px</option><option value="desktop">От 1000 px</option><option value="unknown">Неизвестно</option></select></label>
 <label>Период<select value={String(f.live)} onChange={e=>change({live:e.target.value==='true'})}><option value="true">За всё время</option><option value="false">14 суток</option></select></label>
 <Button onClick={()=>void refresh()}><RefreshCw size={17}/>Обновить</Button></fieldset>
 {busy&&<p role="status">Считаем попытки…</p>}{error&&<p role="alert">{error}</p>}
 {data&&<>{data.undated>0&&<p>Попыток без даты старта — {data.undated}. Они входят только в отчёт за всё время без фильтра дат.</p>}
 {data.groups.length?<><label>Профессия и версия<select value={group} onChange={e=>choose(e.target.value)}><option value="">Все версии</option>{data.groups.map(g=><option key={g.id} value={g.id}>{g.name} · v{g.version}{g.demo?' · Демо':''}</option>)}</select></label>
 <div className="metrics">{[['Начали',total],['Сдали работу',sum('worked')],['Завершили',sum('completed')],['Доля завершений',percent(sum('completed'),total)]].map(([label,v])=><div key={label}><small>{label}</small><strong>{v}</strong></div>)}</div>
 {!f.live&&<p>Полные 14 суток прошли у {sum('mature')} из {total} попыток. Для остальных итог предварительный.</p>}
 <p>В {sum('meaningful')} из {total} попыток школьник выполнил работу, поделился впечатлением и перешёл к выбору следующей пробы.</p>
 <Button tone="white" onClick={()=>csv(groups)}><Download size={17}/>Скачать CSV</Button>
 {groups.map(g=><details className="statGroup" key={g.id}><summary>{g.name} · v{g.version}{g.demo?' · Демо':''}</summary>
 <b>Завершили {g.completed} из {g.started} · {percent(g.completed,g.started)}</b><progress value={g.completed} max={g.started}/>
 <p>Оставили впечатление — {g.reflected} · Перешли к выбору — {g.next}</p>
 <div className="statScroll" tabIndex={0}><table><thead><tr><th>Этап</th>{labels.map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{g.steps.map((s,i)=><tr key={i}><th scope="row">{i+1}. {s.title}</th>{fields.map(k=><td key={k}>{s[k]}</td>)}</tr>)}</tbody></table></div></details>)}
 <small>«Сами» — завершили без пропуска. Ошибка учитывается один раз за этап, даже если было несколько проверок. Исправление означает, что после ошибки повторная проверка прошла успешно.</small></>:<p>За этот период попыток нет. Измени фильтры или начни пробу из каталога.</p>}</>}
 </section>}</>
}