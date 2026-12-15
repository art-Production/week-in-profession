export type Settings={level:'basic'|'advanced';mode:'practice'|'challenge';minutes:number;attempts:number}
export const defaults:Settings={level:'basic',mode:'practice',minutes:0,attempts:0}
export function validSettings(s:Settings){
 return !!s&&['basic','advanced'].includes(s.level)&&['practice','challenge'].includes(s.mode)
 &&Number.isInteger(s.minutes)&&s.minutes>=0&&s.minutes<=60
 &&Number.isInteger(s.attempts)&&s.attempts>=0&&s.attempts<=5
 &&(s.mode==='practice'||s.minutes>0)
}
export function conditions(s:Settings=defaults){
 return [s.level==='advanced'?'Повышенная сложность':'Базовая сложность',s.minutes?(s.mode==='challenge'?'Лимит ':'Ориентир ')+s.minutes+' мин на этап':'Без таймера',s.attempts?'Проверок на этап — '+s.attempts:'Без ограничения попыток'].join(' · ')
}
export type Cell={label:string;choices:string[];key:string}
export type QuizItem={question:string;choices:string[];key:string;why:string}
export const tools={sheet:'Рабочая таблица',choice:'Выбор решения',number:'Расчёт',interview:'Интервью',memo:'Записка с выводом'}
export type Stage={
 dialogue?:{question:string;reply:string}[];cells?:Cell[];quiz?:QuizItem[];pulse?:string;
 title:string;actor:string;mood:'mentor'|'thinking'|'happy';line:string;lesson:string;material:string;task:string;
 tool:keyof typeof tools;options:string[];answer:string;why:string;hint:string;artifact:string;effect:string;unit:string
}
export type Course={settings?:Settings;name:string;area:string;activity:string;brief:string;source:string;final:string;steps:Stage[]}
export type PublicStage=Omit<Stage,'answer'|'why'|'effect'|'cells'|'quiz'>&{cells?:Omit<Cell,'key'>[]}
export type Published=Omit<Course,'source'|'steps'>&{steps:PublicStage[];route?:string[];id:string;version:number}
export type Answer={value:string;note:string}
export function blank():Stage{
 return {title:'',actor:'Артём',mood:'mentor',line:'',lesson:'',material:'',task:'',tool:'choice',options:['',''],answer:'',why:'',hint:'',artifact:'',effect:'',unit:''}
}
export function issues(c:Course){
 const out:{step:number;message:string}[]=[]
 function check(ok:unknown,message:string,step=-1){if(!ok)out.push({step,message})}
 const present=(v:string)=>typeof v==='string'&&v.trim().length>0
 if(c.settings)check(validSettings(c.settings),'Проверь время и количество проверок')
 check(present(c.name)&&c.name.length<=70,'Укажи профессию до 70 символов')
 check(present(c.area)&&present(c.activity),'Заполни направление и занятие')
 check(present(c.source),'Добавь источник фактов для проверки')
 check(present(c.brief)&&present(c.final),'Нужны описание проекта и итоговый вопрос')
 check(c.steps.length===6,'Для публикации нужно ровно шесть этапов')
 const seen=new Set()
 c.steps.forEach((s,i)=>{
  const need=(v:unknown,msg:string)=>check(v,msg,i)
  need(present(s.title)&&!seen.has(s.title.trim().toLowerCase()),'Укажи уникальное название')
  seen.add(s.title.trim().toLowerCase())
  need([s.actor,s.line,s.lesson].every(present),'Заполни персонажа, реплику и объяснение')
  need([s.task,s.material,s.artifact].every(present),'Добавь задание, материалы и название работы')
  need([s.hint,s.why,s.effect].every(present),'Не хватает подсказки, разбора или последствий ошибки')
  if(s.dialogue?.length)need(s.dialogue.length<=8&&s.dialogue.every(q=>present(q.question)&&present(q.reply))&&new Set(s.dialogue.map(q=>q.question.trim())).size===s.dialogue.length,'Заполни ответы и укажи разные вопросы интервью')
  if(s.tool==='sheet'){
   const fields=s.cells||[]
   need(fields.length>0&&new Set(fields.map(f=>f.label.trim())).size===fields.length,'Укажи уникальные поля таблицы')
   for(const f of fields){
    need(present(f.label)&&present(f.key),'Заполни название поля и ключ')
    need(f.choices.length?f.choices.length>=2&&f.choices.every(present)&&new Set(f.choices).size===f.choices.length&&f.choices.includes(f.key):decimal(f.key)!==null,'Проверь варианты и ключ поля «'+f.label+'»')
   }
   for(const q of s.quiz||[])need(present(q.question)&&present(q.why)&&q.choices.length===2&&q.choices.every(present)&&new Set(q.choices).size===2&&q.choices.includes(q.key),'Проверь мини-тест')
  }else if(s.tool==='number'){
   need(decimal(s.answer)!==null,'Укажи числовой ответ')
   need(present(s.unit),'Укажи единицу измерения')
  }else{
   need(s.options.length>=2&&s.options.every(present)&&new Set(s.options.map(x=>x.trim().toLowerCase())).size===s.options.length,'Заполни минимум два разных варианта')
   need(s.options.includes(s.answer)&&present(s.answer),'Отметь верный вариант')
  }
 })
 return out
}
function decimal(v:string){
 const x=v.trim().replace(/^(\d{1,3})[ \u00a0\u202f](\d{3})(?=[.,]|$)/,'$1$2').replace(',','.')
 return /^-?\d{1,10}(\.\d{1,4})?$/.test(x)?Number(x):null
}
export function assess(s:Stage,a:Answer){
 if(typeof a?.value!=='string'||!a.value.trim()||typeof a.note!=='string'||a.note.length>500||a.value.length>2000)throw Error('answer')
 if(s.tool==='sheet'){
  const values=JSON.parse(a.value)
  if(!Array.isArray(values)||values.length!==s.cells?.length||!s.cells.length)throw Error('fields')
  const marks=s.cells.map((f,j)=>{
   const x=values[j]
   if(typeof x!=='string'||(f.choices.length?!f.choices.includes(x):decimal(x)===null))throw Error('value')
   return f.choices.length?x===f.key:decimal(x)===decimal(f.key)
  })
  const ok=marks.every(Boolean)
  return {ok,marks,why:ok?s.why:'',effect:ok?'':s.effect,quiz:ok?s.quiz:undefined}
 }
 if(s.tool==='memo'&&!a.note.trim())throw Error('memo')
 if(s.tool==='number'?decimal(a.value)===null:!s.options.includes(a.value))throw Error('answer')
 const ok=s.tool==='number'?decimal(a.value)===decimal(s.answer):a.value===s.answer
 return {ok,why:s.why,effect:ok?'':s.effect}
}