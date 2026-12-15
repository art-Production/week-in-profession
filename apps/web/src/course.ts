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
export type PublicStage={responseUnit?:string}&Omit<Stage,'answer'|'why'|'effect'|'cells'|'quiz'>&{cells?:Omit<Cell,'key'>[]}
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
export function familiar(t:string){
 return t.replace(/(?<![а-яё])((?:по|под|рас)?считай|умножь|раздели|сравни|проверь|запиши|объясни|составь|покажи|укажи|выбери|заполни|предложи|найди|определи|посмотри|подумай|обрати|обоснуй|согласуй|вычисли|уточни|отметь|оцени|реши|используй|сообщи|сложи|вычти|прочитай|проведи|напиши|представь|сделай|учти|подставь|сопоставь|построй|попроси|попробуй|поясни|сформулируй|посчитай|ответь|установи|подбери|запроси|расставь|рассмотри|уточни|проанализируй)те(?![а-яё])/gi,'$1')
}
export const heading=(t:string)=>t.trim().replace(/[.!?…]+$/,'')
export function studentText<T extends PublicStage>(s:T,index=0):T{
 const line=familiar(s.line).replace(/^Посмотри (?=внимательно |характеристики|условия|заявку)/i, ['Посмотри ','Проверь ','Сравни ','Изучи ','Проверь ','Изучи '][index]||'Посмотри ')
 return {...s,title:heading(s.title),line,lesson:familiar(s.lesson),task:familiar(s.task),hint:familiar(s.hint)}
}
export function memoKey(s:Stage){
 if(s.tool!=='memo')return
 const matches=[...s.answer.matchAll(/(?<![\d:.,-])(\d+(?:[.,]\d+)?)\s*(минут[ыау]?|мин|час(?:а|ов)?|руб(?:лей|ля|ль)?|₽|кг|км|мл|%)(?![а-яё])/gi)]
 if(matches.length!==1)return
 const [,value,label]=matches[0]
 const unit=label.toLowerCase().replace(/^мин.*/,'мин').replace(/^руб.*/,'₽').replace(/^час.*/,'ч')
 if(!/вычисл|рассчит|посчит|определ|подсчит|найди|счита/i.test(s.task))return
 return {value,unit}
}
export function windowFor(s:PublicStage){
 if(s.tool!=='choice'||!s.options.every(t=>/^(?:[01]?\d|2[0-3]):[0-5]\d$/.test(t))||!/окн|интервал|промежут/i.test(s.task+' '+s.title))return
 const spans=[...s.material.matchAll(/(?:с\s+)?((?:[01]?\d|2[0-3]):[0-5]\d)\s*(?:до|по|–|—|-)\s*((?:[01]?\d|2[0-3]):[0-5]\d)/gi)]
 if(spans.length!==1)return
 const [,from,to]=spans[0]
 const minutes=(v:string)=>Number(v.split(':')[0])*60+Number(v.split(':')[1])
 const lo=minutes(from),hi=minutes(to)
 return {from,to,includes:(v:string)=>lo<=hi?minutes(v)>=lo&&minutes(v)<=hi:minutes(v)>=lo||minutes(v)<=hi}
}
export function noteAdvice(note:string,context:string){
 const words=note.toLowerCase().match(/[а-яёa-z]{2,}/g)||[]
 if(new Set(words).size<3)return 'Сформулируй решение своими словами и укажи причину.'
 const facts=context.toLowerCase()
 const linked=words.some(w=>w.length>=5&&facts.includes(w.slice(0,5)))||(note.match(/\d+/g)||[]).some(n=>new Set<string>(facts.match(/\d+/g)||[]).has(n))
 if(!linked)return 'Приведи конкретный факт из материалов или расчёта, на котором основан вывод.'
 if(!/\d|потому|так как|поэтому|поскольку|чтобы|если|из-за|ведь|значит|следовательно|сравн|основан|подтверж/i.test(note))return 'Объясни, почему этот факт важен для решения.'
 return ''
}
export function memoAdvice(s:PublicStage,a:Answer){
 const basic=noteAdvice(a.note,s.material+' '+s.task+' '+a.value)
 if(basic)return basic
 if(s.responseUnit&&a.value.trim()&&!new Set((a.note.match(/\d+(?:[.,]\d+)?/g)||[]).map(decimal)).has(decimal(a.value)))return 'Включи в записку числовой результат своего расчёта.'
 if(s.options.some(t=>t.trim().toLowerCase()===a.note.trim().toLowerCase()))return 'Добавь собственный аргумент к выбранному варианту.'
 if(/сообщени|уведом|согласуй|предложени/i.test(s.task)&&!/предлаг|мож[ен]|смож|готов|прим|принять|соглас|давай|просим|прошу|перен|достав|подтверд|удобн|\?/i.test(a.note))return 'Добавь предложение или вопрос адресату. Что ему нужно сделать дальше?'
 return ''
}
export function assess(s:Stage,a:Answer,legacy=false){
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
 const fail=(effect:string)=>({ok:false,why:'',effect})
 const window=windowFor(s)
 if(window&&(!legacy||a.note)){
  if(!s.options.includes(a.value)||!['Да','Нет'].includes(a.note))return fail('Укажи время и проверь интервал.')
  if(a.value!==s.answer)return fail('Проверь время отправления и прибавь длительность пути.')
  if((a.note==='Да')!==window.includes(a.value))return fail('Время рассчитано верно. Сравни его с обеими границами интервала.')
  return {ok:true,why:familiar(s.why)+' '+a.value+(a.note==='Да'?' входит в ':' вне ')+window.from+'–'+window.to+'.',effect:''}
 }
 if(s.tool==='memo'){
  if(!a.note.trim())throw Error('memo')
  const key=memoKey(s)
  if(!legacy||key&&!s.options.includes(a.value)){
   const advice=memoAdvice({...s,responseUnit:key?.unit},a)
   if(advice)return fail(advice)
   if(key){
    if(decimal(a.value)!==decimal(key.value))return fail('Проверь расчёт и единицы измерения. Затем уточни записку.')
    const stated=[...a.note.matchAll(/(\d+(?:[.,]\d+)?)\s*(минут[ыау]?|мин|руб(?:лей|ля|ль)?|₽|кг|км|мл|%)(?![а-яё])/gi)].filter(m=>m[2].toLowerCase().replace(/^мин.*/,'мин').replace(/^руб.*/,'₽')===key.unit)
    if(stated.length&&!stated.some(m=>decimal(m[1])===decimal(a.value)))return fail('В записке и расчёте разные значения. Укажи итог с единицей измерения.')
    return {ok:true,why:familiar(s.why)+' Пример сообщения. '+s.answer,effect:''}
   }
  }
 }
 if(s.tool==='number'?decimal(a.value)===null:!s.options.includes(a.value))throw Error('answer')
 const ok=s.tool==='number'?decimal(a.value)===decimal(s.answer):a.value===s.answer
 return {ok,why:ok?familiar(s.why):'',effect:ok?'':familiar(s.effect)}
}