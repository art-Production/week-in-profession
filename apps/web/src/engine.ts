import {content} from './engineering.ts'
import type {Attempt} from './catalog.ts'
import {shift,type Story,type Progress} from './story.ts'

export type Values=Record<string,string>
export const requests=[
 {message:'Олег, пришли, пожалуйста, данные с линии.',reply:'У меня записи за всю смену. Подскажи, какую бутылку и какой момент посмотреть.'},
 {message:'Олег, пришли, пожалуйста, итоговый замер бутылки Б из партии № 24.',reply:'Нашёл бутылку Б. Запрошу запись конца розлива и передам её вместе с кодом измерения.'},
 {message:'Олег, подтверди, что бутылка Б бракованная.',reply:'По одному снимку я этого не подтвержу. Давай сначала проверим показание в конце розлива.'}
]
export function cardComplete(v:Values){return !!(v.f0&&v.f1&&v.f2)}
export type Work={requests?:number[];values:Values;checked:boolean;quiz:Values;reflection:string;ran:boolean;skipped?:boolean;versions:Values[]}
export type Lab={done:Work[];current:Work;chats:Progress[]}
export const empty=():Work=>({values:{},checked:false,quiz:{},reflection:'',ran:false,versions:[]})
export function loadLab(a:Attempt):Lab{
 if(a.lab)return a.lab
 const current=empty()
 current.values={f0:a.source==='Мастер смены'?'Письмо Веры № 24-1':a.source?'Догадка стажёра':'',f1:a.phase==='Розлив завершён'?'Завершён':a.phase==='Розлив идёт'?'Идёт':a.phase,question:a.question}
 return {done:[],current,chats:[]}
}
export const readings=[
 ['М1','А','Завершён',500],['М2','Б','Идёт',473],['М3','Б','Завершён',499],
 ['М4','В','Завершён',493],['М4','В','Завершён',493],['М5','Г','Завершён',495]
] as const
export const trial=[
 ['Н1','Д','Завершён',500],['Н2','Е','Завершён',505],
 ['Н3','Ж','Завершён',506],['Н3','Ж','Завершён',506]
] as const
export type Reading=readonly [string,string,string,number]
export const blocks=['Стадия','Повтор','Объём']
export function reference(i:number):Values{
 const v:Values={}
 content[i].fields.forEach((f,j)=>v['f'+j]=f.answer)
 if(i===3)Object.assign(v,{low:'495',high:'505',order:'012',unknown:'Запросить стадию'})
 return v
}
export function runRule(v:Values,rows:readonly Reading[]){
 const seen=new Set<string>()
 return rows.map(([id,,stage,ml])=>{
  const duplicate=seen.has(id)
  if(stage==='Завершён')seen.add(id)
  for(const key of v.order||'012'){
   if(key==='0'&&stage!=='Завершён'){
    if(stage==='Неизвестен'&&v.unknown==='Запросить стадию')return 'Уточнить'
    if(v.f0==='Отложить')return 'Отложить'
   }
   if(key==='1'&&duplicate&&v.f1==='Не учитывать дважды')return 'Повтор'
   if(key==='2'){
    const below=v.f2==='Меньше 495'?ml<+v.low:ml<=+v.low
    const above=v.f3==='Больше 505'?ml>+v.high:ml>=+v.high
    return below||above?'Отклонение':'Норма'
   }
  }
  return 'Уточнить'
 })
}
export function ready(i:number,w:Work):string{
 const v=w.values
 if(i===3){
  if(!v.order||[...v.order].sort().join('')!=='012'||!v.unknown||!v.low||!v.high)return 'Задай порядок, границы и действие для неизвестной стадии.'
  if(![v.low,v.high].every(n=>/^\d{1,4}$/.test(n)&&+n>0)||+v.low>=+v.high)return 'Границы должны быть целыми от 1 до 9999 мл. Нижняя строго меньше верхней.'
 }
 if(i===2&&!/^[0-4]$/.test(v.f6||''))return 'Укажи число разных бутылок от 0 до 4.'
 if(!content[i].fields.every((_,j)=>v['f'+j]?.trim()))return 'Заполни все поля задания.'
 if(i===0&&!v.question?.trim())return 'Выбери сообщение для Олега в планшете.'
 if(i===4&&(!w.ran||!trial.every((_,j)=>v['diff'+j])))return 'Запусти правило и отметь расхождения в каждой строке.'
 if(i===5&&!v.note?.trim())return 'Добавь рекомендацию мастеру.'
 return ''
}
export function ruleFor(l:Lab){
 const w=l.done[3]
 return !w||w.skipped?reference(3):w.values
}
export function checks(i:number,w:Work,lab:Lab){
 const v=w.values
 const rows=content[i].fields.map((f,j)=>({label:f.label,actual:v['f'+j],expected:f.answer}))
 if(i===0&&w.requests?.length)rows.push({label:'Сообщение Олегу',actual:v.question,expected:requests[1].message})
 if(i===3){
  rows[2].actual=(v.f2||'').replace('495',v.low)
  rows[3].actual=(v.f3||'').replace('505',v.high)
  rows.push({label:'Неизвестная стадия',actual:v.unknown,expected:'Запросить стадию'})
  rows.push({label:'Порядок проверок',actual:[...v.order].map(n=>blocks[+n]).join(' → '),expected:v.order==='102'?[blocks[1],blocks[0],blocks[2]].join(' → '):blocks.join(' → ')})
 }
 if(i===4){
  const output=runRule(ruleFor(lab),trial)
  trial.forEach(([id],j)=>rows.push({label:id+' · сверка '+(j+1),actual:v['diff'+j],expected:output[j]===v['f'+j]?'Совпало':'Есть расхождение'}))
 }
 return rows.map(row=>({...row,ok:row.actual===row.expected}))
}
export function traceRule(v:Values){
 const order=[...(v.order||'012')]
 return order.map((k,j)=>({
  id:blocks[+k],next:k==='2'?null:blocks[+order[j+1]]??null,
  exits:k==='0'?[v.f0,v.unknown]:k==='1'?[v.f1]:['Норма','Отклонение']
 }))
}
export function carry(l:Lab){
 const i=l.done.length-1,w=l.done[i]
 if(!w)return ''
 if(w.skipped)return 'Переходим дальше по образцу наставника. Пропущенная работа не засчитана как самостоятельная.'
 const errors=checks(i,w,l).filter(x=>!x.ok)
 if(i===4){
  const out=runRule(ruleFor(l),trial)
  const expected=runRule(reference(3),trial)
  const j=out.findIndex((s,n)=>s!==expected[n])
  if(j>=0)return 'В протоколе есть расхождение. '+trial[j][0]+' · '+trial[j][3]+' мл. Правило выдало «'+out[j]+'», а контроль — «'+expected[j]+'». В записке опирайся на проверенные измерения.'
 }
 if(!errors.length)return content[i].praise
 const notes=[
 'Вера уточнила, что на снимке не видно конца розлива. До сверки с журналом недолив остаётся гипотезой.',
 'Ирина заметила разрыв цепочки. В журнале сравни код бутылки с измерением и меткой завершения.',
 'При проверке журнала мастер нашёл расхождение. Проверь, как твоё правило отработает на этой строке.',
 'В правиле осталось спорное условие. В следующей смене ты увидишь результат именно своей версии.',
 'Перед запиской сверь прогноз и протокол с контрольной нормой. Расхождение ещё не указывает на причину.',
 'Мастер попросил отделить наблюдения от предположений.'
 ]
 return notes[i]+' Проверь поле «'+errors[0].label+'».'
}
export function graph(l:Lab):Story{
 const i=l.done.length
 if(!i||i>=6)return shift
 const d=content[i]
 return {
  welcome:{speaker:'Артём',mood:carry(l)===content[i-1].praise?'happy':'thinking',text:carry(l),next:'alert'},
  alert:{speaker:d.npc,mood:'thinking',text:d.line,next:'lesson'},
  lesson:{speaker:'Артём',mood:'mentor',text:d.lesson,next:'brief'},
  brief:{speaker:'Артём',mood:'mentor',text:d.assignment,task:true}
 }
}
export function advance(l:Lab,p:Progress):Lab{
 const i=l.done.length
 if(i>=6||!l.current.checked||(!l.current.skipped&&ready(i,l.current)))return l
 return {done:[...l.done,l.current],current:empty(),chats:[...l.chats,p]}
}
export function freshProgress():Progress{
 return {node:'welcome',trail:[],offset:0,opened:false,asked:[],chat:[],draft:'',read:false,seen:false,pin:false}
}
