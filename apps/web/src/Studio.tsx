import {expertMode as expert} from './apiRoot'
import {createPortal} from 'react-dom'
import {CourseSettings} from './CourseSettings'
import {Statistics} from './Statistics'
import {EditorFields} from './Worksheet'
import {useEffect,useState} from 'react'
import {Button,Prose} from '@week/ui'
import {ArrowLeft,CheckCircle2,ChevronDown,ChevronUp,Copy,FilePlus2,Play,Save,Sparkles,Trash2} from 'lucide-react'
import {memoKey,studentText,blank,issues,tools,type Course,type Stage} from './course'
import {api,Player} from './CoursePlayer'

const roles={author:'Автор',reviewer:'Проверяющий',publisher:'Издатель'}
type Role=keyof typeof roles
const actions:Record<string,string>={create:'Создание',save:'Сохранение',approve:'Утверждение',publish:'Публикация',withdraw:'Снятие с публикации',proof:'Успешный прогон',restore:'Восстановление версии'}
type Row={example?:boolean;id:string;rev:number;live:number;approved:number;name:string}
type Doc=Row&{data:Course;versions:number[];proof?:{rev:number;at:number};log:{op:string;rev:number;at:number;role:Role;detail:unknown}[]}
type Proposal={token:string;patch:Partial<Stage>&Partial<Course>&{plan?:Partial<Course>;preset?:boolean}}
const initial=():Course=>({name:'Новая профессия',brief:'',source:'',area:'',activity:'',final:'Что тебе хотелось бы попробовать ещё раз?',steps:[blank()]})
const labels:Record<string,string>={options:'Варианты ответа',answer:'Предложенный ключ',title:'Название этапа',actor:'Кто говорит',line:'Реплика персонажа',lesson:'Вводная',task:'Что сделать',artifact:'Что останется в портфолио',tool:'Инструмент',final:'Итоговая рефлексия',material:'Материалы для школьника',hint:'Подсказка',why:'Разбор верного решения',effect:'Что произойдёт при ошибке',name:'Профессия',area:'Направление',activity:'Занятие',brief:'Описание проекта для каталога',source:'Источник фактов · только для автора',unit:'Единица измерения'}
function download(data:Course){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download='course.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
export function Studio(){
 const [past,inspect]=useState<Course>()
 const [role,switchRole]=useState<Role>('author'),[key,token]=useState('')
 const [rows,list]=useState<Row[]>([]),[doc,open]=useState<Doc>(),[draft,set]=useState<Course>(initial)
 const [index,select]=useState(-1),[page,view]=useState('edit'),[busy,wait]=useState(''),[error,warn]=useState('')
 const [proposal,offer]=useState<Proposal>(),[confirmed,confirmCheck]=useState(false),[accepted,accept]=useState('')
 const [previewRun,restart]=useState(0)
 const [preview,play]=useState<number|null>(null),[consent,agree]=useState(false)
 const [budget,quota]=useState<{remaining:number;used:number;limit:number;enabled:boolean}>()
 const dirty=!!doc&&JSON.stringify(doc.data)!==JSON.stringify(draft)
 const editable=role==='author'&&!busy&&!proposal
 const problems=issues(draft)
 const step=draft.steps[index]
 const ready=!!doc&&!dirty&&!problems.length
 const send=<T,>(op:string,fields:object={})=>api<T>({op,role,id:doc?.id,rev:doc?.rev,...fields},key)
 useEffect(()=>{
  let active=true
  quota(undefined)
  if(role==='author'&&doc&&!busy){
   const read=()=>send<NonNullable<typeof budget>>('budget').then(x=>{if(active)quota(x)}).catch(()=>{if(active)quota(undefined)})
   void read()
   const timer=setInterval(read,60000)
   return ()=>{active=false;clearInterval(timer)}
  }
 },[doc?.id,role,key,busy])
 function load(x:Doc){
  open(x);inspect(undefined);set(x.data);accept('');offer(undefined);confirmCheck(false);play(null)
 }
 async function run(label:string,fn:()=>Promise<void>){
  if(busy)return
  wait(label);warn('')
  try{await fn()}catch(e){warn((e as Error).message)}finally{wait('')}
 }
 function refresh(){return run('Открываем библиотеку',async()=>{list(await send('list'))})}
 useEffect(()=>{void refresh()},[])
 useEffect(()=>{
  if(!dirty&&!busy)return
  const stop=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=true}
  window.addEventListener('beforeunload',stop)
  return ()=>window.removeEventListener('beforeunload',stop)
 },[dirty,busy])
 function library(){if(!dirty||confirm('Закрыть без сохранения правок?')){open(undefined);select(-1);view('edit');offer(undefined);accept('');agree(false);void refresh()}}
 function operation(op:string,fields:object={}){
  return run(actions[op]||'Открываем',async()=>{
   const x=await send<Doc>(op,fields);load(x)
   if(['get','create','restore'].includes(op)){select(-1);view('edit')}
   if(op==='proof')view('review')
  })
 }
 function changeRole(r:Role){
  if(dirty||busy)return
  switchRole(r);if(!expert)token('');warn('');confirmCheck(false);offer(undefined);agree(false)
 }
 function update(x:Partial<Stage>){set({...draft,steps:draft.steps.map((s,i)=>i===index?{...s,...x}:s)})}
 function field(k:string,multi=true){
  const value=String((step||draft)[k as keyof (Stage|Course)]||'')
  const attr={value,maxLength:k==='source'?10000:k==='name'?70:k==='area'||k==='activity'?60:2000,onChange:(e:{target:{value:string}})=>step?update({[k]:e.target.value}):set({...draft,[k]:e.target.value})}
  return <label key={k}>{labels[k]}{multi?<textarea rows={k==='source'?6:3} {...attr}/>:<input {...attr}/>}</label>
 }
 function rearrange(action:number){
  const steps=[...draft.steps]
  if(action===0){if(!confirm('Убрать этот этап из черновика?'))return;steps.splice(index,1);select(Math.min(index,steps.length-1))}
  else if(action===2){steps.splice(index+1,0,{...step,title:step.title+' · копия'});select(index+1)}
  else{steps.splice(index+action,0,...steps.splice(index,1));select(index+action)}
  set({...draft,steps})
 }
 function generate(mode:string){
  return run(mode==='week'?'Собираем план и сцены последовательно. Это может занять несколько минут.':'GigaChat готовит предложение',async()=>offer(await send('generate',{mode,index})))
 }
 function apply(){
  if(!proposal)return
  const p=proposal.patch
  if(p.steps)set({...draft,final:p.final||draft.final,steps:p.steps.map(s=>({...blank(),...s}))})
  else update(p)
  accept(proposal.token);offer(undefined)
 }
 const [menu,mount]=useState<HTMLElement|null>(null)
 useEffect(()=>{mount(document.getElementById('studioMenu'))},[])

 const toolbar=<>
 {expert&&<p className="reply">Демоверсия конструктора. Переключай роли в верхнем меню. Общие примеры можно менять прямо здесь. Новые стажировки видны только тебе. Используй учебные данные. <a href="/">Вернуться на основной сайт</a></p>}
 {doc&&<button className="crumb" onClick={library} disabled={!!busy}><ArrowLeft size={18}/>Мои стажировки</button>}
 {menu&&createPortal(<div className="studioAccess">
 <label>Роль<select aria-label="Роль в конструкторе" value={role} disabled={dirty||!!busy||preview!==null} onChange={e=>changeRole(e.target.value as Role)}>{Object.entries(roles).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label>
 {!expert&&<details><summary>Доступ к конструктору</summary><div>
 <b>Права участников</b><p>Автор создаёт и редактирует стажировку. Проверяющий сверяет её с источниками. Издатель открывает проверенную версию в каталоге.</p>
 <p>При локальной разработке без настроенных ключей можно переключать роли. На сервере для каждой роли нужен свой ключ.</p>
 <label>Ключ роли<input type="password" autoComplete="off" aria-label="Ключ роли на сервере" value={key} onChange={e=>token(e.target.value)}/></label>
 <Button disabled={!!busy||dirty} onClick={e=>{e.currentTarget.closest('details')?.removeAttribute('open');if(doc)void operation('get',{id:doc.id});else void refresh()}}>Войти в конструктор</Button></div></details>}
 </div>,menu)}</>
 const notice=<>{busy&&<p className="reply" role="status">{busy}…</p>}{error&&<p className="studioError" role="alert">{error}</p>}</>
 if(!doc)return <div className="explore studio">{toolbar}<Statistics key={role+key} role={role} secret={key}/>{notice}
 {role==='author'&&<div className="newCourse"><Button tone="lime" disabled={!!busy} onClick={()=>operation('create',{data:initial()})}><FilePlus2 size={18}/>Создать стажировку</Button>
 <details><summary>Начать с шаблона</summary><p>Шаблон создаёт отдельный черновик. Исходная стажировка и работы школьников останутся без изменений.</p>
 <div className="chips">{[['economy','Экономист · 6 заданий'],['analyst','Системный аналитик · 1 этап']].map(([template,title])=><Button tone="white" key={template} disabled={!!busy} onClick={()=>operation('create',{template,data:initial()})}>{title}</Button>)}</div></details></div>}
 {rows.some(x=>x.example)&&<section><h2>Примеры готовых стажировок</h2>
 <p>Открой стажировку, чтобы посмотреть сцены и задания. Сохранённые изменения увидят другие авторы. В каталоге останется опубликованная версия до следующего выпуска.</p>
 {rows.filter(x=>x.example).map(x=><div key={x.id} className="demoCourse">
 <button className="option" disabled={!!busy} onClick={()=>operation('get',{id:x.id})}><b>{x.name}</b> · {x.live?'Опубликовано · v'+x.live:'Не опубликовано'}{x.rev!==x.live?' · Редакция '+x.rev:''}</button>
 {!!x.live&&<a className="btn white" href={'#course/'+x.id}>Пройти</a>}</div>)}</section>}
 <div className="page-title"><h2>Мои стажировки</h2>{role==='author'&&<label className="btn white">Импорт JSON<input hidden type="file" accept=".json" onChange={async e=>{const f=e.target.files?.[0];if(!f)return;e.target.value='';try{if(f.size>280000)throw Error();await operation('create',{data:JSON.parse(await f.text()),origin:true})}catch{warn('Нужен JSON конструктора до 280 КБ.')}}}/></label>}</div>
 {!rows.some(x=>!x.example)&&!busy&&<p>Здесь появятся сохранённые версии.</p>}
 {rows.filter(x=>!x.example).map(x=><button key={x.id} className="option" disabled={!!busy} onClick={()=>operation('get',{id:x.id})}><b>{x.name||'Без названия'}</b> · Редакция {x.rev} · {x.live?'В каталоге v'+x.live:x.approved?'Утверждено':'Черновик'}</button>)}</div>
 if(preview!==null){
  const slice=preview<0?draft.steps:[draft.steps[preview]]
  return <div className="explore studio"><div className="studioBar"><Button tone="white" disabled={!!busy} onClick={()=>play(null)}><ArrowLeft/>В редактор</Button><b>Предпросмотр · без сохранения попытки</b></div>{notice}
  <Player key={previewRun} restart={()=>restart(n=>n+1)} course={{...draft,id:doc.id,version:doc.rev,steps:slice.map((s,j)=>studentText({...s,responseUnit:memoKey(s)?.unit},preview<0?j:preview))}} check={(n,answer)=>send('previewAnswer',{index:preview<0?n:preview,answer})} finish={preview<0?answers=>operation('proof',{answers}):undefined}/></div>
 }
 return <div className="explore studio">{toolbar}
 <div className="page-title"><div><small>Редакция {doc.rev} · {dirty?'Есть изменения':'Сохранено'}{doc.live?' · В каталоге v'+doc.live:''}</small><h1>{draft.name||'Без названия'}</h1></div>
 <div className="chips">
 <Button tone="white" disabled={!!busy||!!proposal} onClick={()=>{
 if(!dirty&&draft.steps.length===1&&!problems.some(x=>x.step===0))play(0)
 else if(ready)play(-1)
 else {view('review');warn(dirty?'Сохрани изменения перед просмотром.':'Для полного прогона исправь замечания ниже. Отдельный этап можно открыть в редакторе.')}
 }}><Play size={18}/>{draft.steps.length===1?'Посмотреть этап':'Пройти неделю'}</Button>
 <Button tone="primary" disabled={!!busy||!!proposal} onClick={()=>{
 view('review');warn('')
 if(doc.live===doc.rev||!ready||!doc.proof||doc.approved!==doc.rev){requestAnimationFrame(()=>document.querySelector('.studioReview')?.scrollIntoView({block:'start'}));return}
 if(role!=='publisher'){changeRole('publisher');return}
 if(confirm('Открыть эту версию всем в каталоге?'))void operation('publish')
 }}>{doc.live===doc.rev?'Опубликовано':role!=='publisher'&&doc.approved===doc.rev?'Перейти к выпуску':'Опубликовать профессию'}</Button>
 {role==='author'&&<Button disabled={!dirty||!!busy||!!proposal} onClick={()=>operation('save',{data:draft,token:accepted})}><Save size={18}/>Сохранить</Button>}</div></div>
 <div className="chips">{[['edit','Редактор'],['review','Проверка и выпуск'],['history','История']].map(([k,t])=><Button disabled={!!busy||!!proposal} tone={page===k?'primary':'white'} key={k} onClick={()=>view(k)}>{t}</Button>)}<Button tone="quiet" onClick={()=>download(draft)}>Экспорт JSON</Button></div>{notice}
 {page==='edit'?<div className="studioGrid"><aside className="panel">
 <button disabled={!!busy||!!proposal} aria-pressed={index===-1} onClick={()=>select(-1)}>О проекте</button>
 {draft.steps.map((s,i)=><button disabled={!!busy||!!proposal} key={i} aria-pressed={index===i} onClick={()=>select(i)}>{i+1}. {s.title||'Новый этап'}{problems.some(p=>p.step===i)&&' · заполнить'}</button>)}
 {draft.steps.length<6&&editable&&<button onClick={()=>{select(draft.steps.length);set({...draft,steps:[...draft.steps,blank()]})}}>＋ Добавить этап</button>}</aside>
 <div className="panel studioFields">
 {role==='author'&&<section className="aiBox"><b><Sparkles size={17}/> GigaChat</b>
 {budget&&<p role="status">{budget.enabled?'Доступно запросов — '+budget.remaining+'. Использовано с ключом автора — '+budget.used+' из '+budget.limit+'.':'Генерация отключена. Проверь подключение GigaChat.'}</p>}
 <small>План или одна правка — 1 запрос. Неделя — до 7 запросов. Остаток учитывает общий лимит сервиса. Обновление в 00:00 по Екатеринбургу.</small>
 {proposal?<><p>Предложение модели. Изменения вступят в силу после принятия и сохранения.</p>
 {proposal.patch.steps?<><p>Новый план заменит текущие этапы вместе с заданиями и ответами. {proposal.patch.preset?'Для экономиста сохранены проверяемые задачи и ответы исходного шаблона. GigaChat предлагает новые реплики и вводные.':'Проверь данные, инструменты и ответы. Если этап не заполнен, открой его после принятия плана и повтори генерацию сцены.'}</p>{proposal.patch.plan&&<details><summary>Предложенный план GigaChat</summary>{proposal.patch.plan.steps?.map((t,j)=><p key={j}>{j+1}. {t.title}</p>)}</details>}{proposal.patch.plan&&<p>Готово сцен · {proposal.patch.steps.filter(s=>s.line&&s.lesson).length} из 6. Недостающие можно создать по одной.</p>}{proposal.patch.steps.map((s,i)=><details key={i}><summary>{i+1}. {s.title}</summary><p>Было · {draft.steps[i]?.title||'—'}</p><p>{s.artifact} · {tools[s.tool]}</p><p>{s.line||'Сцена пока не создана'}</p><p>{s.lesson}</p><p>{s.material}</p><p>{s.task}</p>{s.answer?<><p>{s.options?.filter(Boolean).join(' / ')}</p><p>Ключ · {s.answer} {s.unit}</p><p>{s.why}</p><p>Подсказка · {s.hint}</p><p>{s.effect}</p></>:<p>{(s as Stage & {generationError?:string}).generationError||'Проверь и заполни задание'}</p>}</details>)}<p>{proposal.patch.final}</p></>:Object.entries(proposal.patch).map(([k,v])=><div key={k}><h3>{labels[k]}</h3><del>{String(step[k as keyof Stage])}</del><p>{k==='tool'?tools[v as keyof typeof tools]:Array.isArray(v)?v.join(' · '):String(v)}</p></div>)}
  {proposal.patch.steps&&!proposal.patch.preset&&proposal.patch.plan&&<p role="status">Заданий с ключом · {proposal.patch.steps.filter(s=>s.answer).length} из {proposal.patch.steps.length}. Для незаполненных этапов после сохранения выбери «Предложить сцену». Повторная генерация всей недели заменит и готовые задания.</p>}
 <div className="chips"><Button onClick={apply}>Принять в черновик</Button><Button tone="white" onClick={()=>offer(undefined)}>Отклонить</Button></div></>:
 <><label className="consent"><input type="checkbox" checked={consent} onChange={e=>agree(e.target.checked)}/>Разрешаю отправить учебные материалы без личных данных</label>
 {dirty?<small>Сначала сохрани правки.</small>:<div className="chips">{(step?[['scene','Предложить сцену'],['shorten','Сократить реплику'],['hints','Подсказка'],['question','Вопрос с вариантами']]:[['week','Сгенерировать неделю'],['plan','Только план']]).map(([m,t])=><Button key={m} disabled={!consent||!!busy||!budget?.enabled||budget.remaining<(m==='week'?7:1)} onClick={()=>generate(m)}>{t}</Button>)}</div>}</>}
 </section>}
 <fieldset disabled={!editable}>
 {!step?<><h2>О проекте</h2><CourseSettings value={draft.settings} onChange={settings=>set({...draft,settings})}/>{field('name',false)}<div className="studioPair">{field('area',false)}{field('activity',false)}</div>{field('brief')}{field('source')}<Materials send={send} add={excerpt=>set({...draft,source:[draft.source,excerpt].filter(Boolean).join('\n')})} remaining={10000-draft.source.length}/>{field('final')}</>:
 <>
 <div className="studioBar"><h2>Этап {index+1}</h2><div className="chips">{[[1,'Ниже'],[-1,'Выше'],[2,'Дублировать'],[0,'Удалить']].map(([n,t],j)=>{const Icon=[ChevronDown,ChevronUp,Copy,Trash2][j];return <Button key={t} aria-label={String(t)} title={String(t)} tone="quiet" disabled={[index===draft.steps.length-1,index===0,draft.steps.length===6,draft.steps.length<2][j]} onClick={()=>rearrange(Number(n))}><Icon size={16}/></Button>})}</div></div>
 {field('title',false)}<div className="studioPair">{field('actor',false)}<label>Эмоция<select value={step.mood} onChange={e=>update({mood:e.target.value as Stage['mood']})}><option value="mentor">Объясняет</option><option value="happy">Радуется</option><option value="thinking">Задумывается</option></select></label></div>
 {field('line')}{field('lesson')}{field('material')}
 <details><summary>Интервью перед заданием · {step.dialogue?.length||0}</summary>
 <p>Перед открытием инструмента стажёр задаст эти вопросы в разделе «Коллеги».</p>
 {step.dialogue?.map((q,j)=><div key={j} className="reply">{(['question','reply'] as const).map(k=><label key={k}>{k==='question'?'Вопрос стажёра':'Ответ коллеги'}<textarea maxLength={k==='question'?300:600} value={q[k]} onChange={e=>update({dialogue:step.dialogue!.map((x,n)=>n===j?{...x,[k]:e.target.value}:x)})}/></label>)}<Button tone="quiet" onClick={()=>update({dialogue:step.dialogue!.filter((_,n)=>n!==j)})}>Удалить вопрос</Button></div>)}
 <Button tone="white" disabled={(step.dialogue?.length||0)>=8} onClick={()=>update({dialogue:[...(step.dialogue||[]),{question:'',reply:''}]})}>Добавить вопрос</Button></details><h2>Рабочее задание</h2>
 <label>Инструмент<select value={step.tool} onChange={e=>update({tool:e.target.value as Stage['tool'],answer:'',cells:step.cells||[]})}>{Object.entries(tools).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>
 {field('task')}{field('artifact',false)}
 {step.tool==='sheet'?<EditorFields s={step} update={update}/>:step.tool==='number'?<div className="studioPair"><label>Эталонное число<input value={step.answer} onChange={e=>update({answer:e.target.value})}/></label>{field('unit',false)}</div>:<>
 <p>Поставь отметку у верного варианта.</p>
 {step.options.map((o,j)=><div className="variantRow" key={j}><input type="radio" name="correct" checked={!!o&&step.answer===o} aria-label={'Верный вариант '+(j+1)} onChange={()=>update({answer:o})}/><input aria-label={'Вариант '+(j+1)} maxLength={350} value={o} onChange={e=>update({options:step.options.map((v,k)=>k===j?e.target.value:v),answer:step.answer&&step.answer===o?e.target.value:step.answer})}/><Button aria-label="Убрать вариант" tone="quiet" disabled={step.options.length<=2} onClick={()=>update({options:step.options.filter((_,k)=>k!==j),answer:step.answer===o?'':step.answer})}><Trash2 size={16}/></Button></div>)}
 {step.options.length<6&&<Button tone="quiet" onClick={()=>update({options:[...step.options,'']})}>Добавить вариант</Button>}</>}
 {field('hint')}{field('why')}{field('effect')}</>}
 </fieldset>
 {step&&draft.steps.length>1&&<Button disabled={dirty||!!busy||!!proposal||problems.some(x=>x.step===index)} onClick={()=>play(index)}><Play/>Посмотреть этап</Button>}
 </div></div>:page==='review'?<section className="panel studioReview">
 <h2>Готовность к публикации</h2>
 {doc.live===doc.rev&&!dirty?<p>Эта версия уже в каталоге.</p>:<div className="reply"><b>Следующий шаг</b>
 <p>{dirty?'Сохрани изменения.':!ready?'Заполни шесть этапов и исправь замечания.':!doc.proof?'Нажми «Пройти неделю», реши все задания и зафиксируй прогон.':doc.approved!==doc.rev?'Проверяющий сверяет материалы и утверждает редакцию.':'Издатель может открыть эту версию в каталоге.'}</p>
 {ready&&doc.proof&&!doc.approved&&role!=='reviewer'&&<Button tone="white" onClick={()=>changeRole('reviewer')}>Перейти к проверке</Button>}
 {ready&&doc.approved===doc.rev&&role!=='publisher'&&<Button tone="white" onClick={()=>changeRole('publisher')}>Перейти к роли издателя</Button>}
 </div>}
 {dirty&&<p>Сохрани изменения. Предыдущий прогон и утверждение будут сброшены.</p>}
 {problems.map((e,i)=><button key={i} className="option" onClick={()=>{select(e.step);view('edit')}}>{e.step<0?'Проект':'Этап '+(e.step+1)} · {e.message}</button>)}
 {ready&&<p><CheckCircle2 size={17}/> Все шесть этапов заполнены. Порядок переходов линейный.</p>}
 <h3>Пробное прохождение</h3><p>{doc.proof&&!dirty?'Пройдено · '+new Date(doc.proof.at).toLocaleString('ru'):'Пройди неделю в предпросмотре и зафиксируй результат.'}</p>
 <h3>Содержательная проверка</h3>
 <Prose>{doc.approved&&!dirty?'Редакция утверждена.':'В роли проверяющего сверь данные, ответы и формулировки с источником.'}</Prose>
 {role==='reviewer'&&<><label className="consent"><input type="checkbox" checked={confirmed} onChange={e=>confirmCheck(e.target.checked)}/>Факты, ответы и последовательность заданий проверены</label><Button disabled={!!busy||!confirmed||!doc.proof||!ready||!!doc.approved} onClick={()=>operation('approve',{confirm:confirmed})}>Утвердить редакцию</Button></>}
 <h3>Каталог</h3><p>Издатель открывает утверждённую версию школьникам. Текущие попытки сохранят свою версию.</p>
 {role==='publisher'&&<div className="chips"><Button disabled={!!busy||!ready||doc.approved!==doc.rev||doc.live===doc.rev} onClick={()=>{if(confirm('Открыть эту версию всем в каталоге?'))void operation('publish')}}>Опубликовать</Button>{!!doc.live&&<Button tone="quiet" disabled={!!busy} onClick={()=>{if(confirm('Закрыть новые старты?'))void operation('withdraw')}}>Снять с публикации</Button>}</div>}
 {!!doc.live&&<a href={'#course/'+doc.id}>Открыть в каталоге</a>}</section>:
 <section className="panel studioReview"><h2>История выпуска</h2>{past&&<div className="reply"><Button tone="white" onClick={()=>inspect(undefined)}>Закрыть версию</Button><h3>{past.name}</h3><Prose>{past.brief}</Prose><Prose>{past.source}</Prose>{past.steps.map((s,i)=><details key={i}><summary>{i+1}. {s.title}</summary>{Object.entries(s).map(([k,v])=><p key={k}><b>{labels[k]||k} · </b>{String(v)}</p>)}</details>)}</div>}
 {doc.log.map((e,i)=><article key={i}><b>{actions[e.op]} · v{e.rev}</b><p>{roles[e.role]} · {new Date(e.at).toLocaleString('ru')}</p>{['create','save','restore'].includes(e.op)&&<div className="chips"><Button tone="white" disabled={!!busy} onClick={()=>run('Открываем версию',async()=>{inspect(await send<Course>('revision',{version:e.rev}));window.scrollTo(0,0)})}>Посмотреть v{e.rev}</Button>{e.rev!==doc.rev&&editable&&<Button disabled={dirty} tone="quiet" onClick={()=>operation('restore',{version:e.rev})}>Восстановить как черновик</Button>}</div>}{!!e.detail&&<details><summary>Источник и предложение</summary><pre>{JSON.stringify(e.detail,null,2)}</pre></details>}</article>)}</section>}
 </div>
}type Fragment={ref:string;text:string}
function Materials({send,add,remaining}:{send:<T>(op:string,fields:object)=>Promise<T>;add:(excerpt:string)=>void;remaining:number}){
 const [rows,set]=useState<Fragment[]>([]),[selected,select]=useState<number[]>([])
 const [error,warn]=useState(''),[name,rename]=useState(''),[busy,wait]=useState(false),[filter,search]=useState('')
 const excerpt=selected.length?[name,...rows.flatMap((f,i)=>selected.includes(i)?[f.ref+' · '+f.text]:[])].join('\n'):''
 async function upload(f:File){
  set([]);select([]);warn('');wait(true);search('');rename(f.name)
  try{
   if(f.size>10485760)throw Error('Максимальный размер файла — 10 МиБ.')
   const content=await new Promise<string>((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(String(reader.result).split(',')[1])
    reader.onerror=()=>reject(Error('Не удалось прочитать файл.'))
    reader.readAsDataURL(f)
   })
   const data=await send<Fragment[]>('extract',{content,ext:f.name.split('.').pop()?.toLowerCase()})
   if(!data.length)throw Error('Текст не найден. Для скана введи нужные сведения вручную.')
   set(data)
  }catch(e){warn((e as Error).message)}finally{wait(false)}
 }
 return <div className="sourcePicker"><label>Материалы · TXT, PDF, DOCX, PPTX до 10 МиБ<input type="file" disabled={busy} accept=".txt,.pdf,.docx,.pptx" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void upload(f)}}/></label>
 <small>Файл разбирается на сервере приложения. Проверь выбранные фрагменты и убери личные данные до генерации.</small>
 {busy&&<p role="status">Извлекаем текст…</p>}{error&&<p role="alert">{error}</p>}
 {!!rows.length&&<><h3>{name}</h3>
 <input type="search" aria-label="Поиск по материалам" placeholder="Найти фрагмент" value={filter} onChange={e=>search(e.target.value)}/>
 <div className="fragments">{rows.map((r,i)=>r.text.toLowerCase().includes(filter.toLowerCase())&&<label className="consent" key={i}><input type="checkbox" checked={selected.includes(i)} onChange={()=>select(selected.includes(i)?selected.filter(n=>n!==i):[...selected,i])}/><span><b>{r.ref}</b><br/>{r.text}</span></label>)}</div>
 <p>Выбрано · {selected.length}. Символов · {excerpt.length} из {Math.max(0,remaining-1)} доступных.</p>
 <Button disabled={!excerpt||excerpt.length>remaining-1} onClick={()=>{add(excerpt);set([]);select([])}}>Добавить в источники</Button>
 <Button tone="quiet" onClick={()=>set([])}>Закрыть</Button></>}
 </div>
}
