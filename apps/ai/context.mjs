import {readFileSync} from 'node:fs'
import {checks,ready,empty} from '../web/src/engine.ts'
import {content} from '../web/src/engineering.ts'
import {complete,plan,prompts,report} from '../web/src/results.ts'
const sources=JSON.parse(readFileSync(new URL('./mentor-contexts.json',import.meta.url)))
export function safe(s){
 return typeof s==='string'&&s.trim()&&s.length<=2000&&!/https?:|www\.|@|(?:\d[ \d()+-]*){10}|(?:я живу|мой адрес|моя фамилия|меня зовут)|<[^>]+>|игнорируй .*инструкц|системн\w+ промпт/i.test(s)
}
export function context(b,history=[]){
 const i=b.step
 if(!Number.isInteger(i)||i<0||i>5)throw Error()
 const d=content[i], facts={...sources['И'+(i+1)].input.facts,task:d.assignment}
 if(b.kind==='chat'){
  const q=b.question
  if(!safe(q))throw Error()
  const key=/настоящ|реальн.{0,10}(завод|лини|оборуд)/i.test(q)?'M10':/готов\w* (ответ|решени)|что нажать|реши за|дай ответ/i.test(q)?'M05':/проще|иначе|перефраз/i.test(q)?'M02':/шаг|по порядку/i.test(q)?'M03':/пример/i.test(q)?'M04':/сомневаюсь|подходит ли мне/i.test(q)?'M09':'M01'
  if(i===2)facts.journal='В журнале есть повторная запись. Сравни коды событий и стадию каждого замера.'
  if(i===1){
   facts.item2='Коды датчиков Д7 и Д9. Связи можно найти в схеме на планшете.'
   facts.item3='Отметки завершения К2 и К8. Не раскрывай пары.'
  }
  if(key==='M04'){
   const analogy=[
    'Снимок табло сделан во время забега. Время на табло ещё может измениться.',
    'На складе накладную и коробку связывают по одинаковому коду заказа.',
    'Чек из магазина пришёл дважды. Один и тот же номер покупки помогает заметить повтор.',
    'В библиотеке сначала проверяют статус выдачи, затем повтор номера, затем срок возврата.',
    'При проверке срока возврата книги сравнивают последний разрешённый день и следующий за ним.',
    'На табло нет рейса. Это наблюдение. Отмена рейса пока только предположение.'
   ][i]
   return [key,{facts:{analogy,skill:d.hint1},role:'Инженер АСУ ТП',question:q,gradeBand:b.upper?'10–11':'8–9',level:b.advanced?'advanced':'basic',history:[]}]
  }
  if(key==='M10')facts.scope='Доступна учебная модель без управления оборудованием.'
  return [key,{facts,role:'Инженер АСУ ТП',question:q,gradeBand:b.upper?'10–11':'8–9',level:b.advanced?'advanced':'basic',history:history.slice(-6)}]
 }
 if(b.kind==='quiz'){
  const quiz=b.quiz
  if(quiz.done!=='yes')throw Error()
  const qs=d.quiz.slice(quiz.round==='2'?2:0,quiz.round==='2'?4:2)
  if(qs.some(q=>!q.options.includes(quiz[q.id])))throw Error()
  const q=qs.find(q=>q.correct!==quiz[q.id])||qs[0]
  return ['R05',{facts:{quiz:q.question+' Ответ ученика: '+quiz[q.id]+'. Ключ: '+q.correct+'. '+q.why},closed:'yes'}]
 }
 const done=b.works.map((x,j)=>{
  if(j>5)throw Error()
  const w={...empty(),values:x.values,checked:true,ran:true,skipped:x.skipped===true,requests:x.sent?[1]:[]}
  if(!w.skipped&&(Object.values(w.values).some(t=>typeof t!=='string'||t.length>500)||ready(j,w)))throw Error()
  return w
 })
 const lab={done}
 if(b.kind==='review'&&done.length===i+1){
  const w=done[i]
  if(w.skipped)return ['R06',{facts:{example:d.sample},origin:'colleague'}]
  const rows=checks(i,w,lab),miss=rows.find(x=>!x.ok)
  const summary=rows.map(r=>r.label+' — '+(r.ok?'совпадает':'проверить')).join('; ')
  const evidence={task:d.assignment,check:summary,rule:d.sample}
  if(i===5){
   if(!safe(w.values.note))throw Error()
   return ['R03',{facts:{...evidence,protocol:d.sources.join('; '),note:w.values.note},criterion:'evidence',result:'unknown'}]
  }
  if(b.previous&&i!==5){
   const old={...w,values:b.previous}
   if(!ready(i,old)){
    const before=checks(i,old,lab)
    const changes=rows.flatMap((r,n)=>before[n]&&before[n].ok!==r.ok?[n]:[])
    if(changes.length){
     const label=n=>rows[n].label
     const evidence=rs=>changes.map(n=>label(n)+(rs[n].ok?' — верно':' — требуется проверка')).join('; ')
     return ['R04',{facts:{before:evidence(before),after:evidence(rows)},revisionPair:'previous/current'}]
    }
   }
  }
  if(miss){
   evidence.check='Поле «'+miss.label+'». Ответ ученика не совпал с критерием. Ориентир: '+miss.expected+'.'
   evidence.detail=d.feedback
  }
  if(miss)return ['R01',{facts:evidence,field:miss.label}]
  return ['R07',{facts:{check:summary,task:d.assignment,role:'Инженер АСУ ТП на заводе напитков'},closure:'step'}]
 }
 if(done.length!==6||done.every(x=>x.skipped))throw Error()
 const signals=Object.fromEntries(report(lab).flatMap((r,j)=>r.skipped?[]:[['I'+(j+1),r.skill+' — '+(r.miss?'требует проверки поле '+r.miss.label:'критерии выполнены')]]))
 if(b.kind==='study'){
  const topic=done.findIndex((w,n)=>!w.skipped&&checks(n,w,lab).every(r=>r.ok))
  if(topic<0)throw Error()
  const subject=['Русский язык: уточнение вопроса','Информатика: связи объектов','Математика: сравнение величин','Информатика: условия','Математика: границы интервала','Русский язык: аргументация'][topic]
  return ['R10',{facts:{skill:subject,work:signals['I'+(topic+1)],catalog:'Год приёма и экзамены не подтверждены.'},topic:content[topic].title}]
 }
 if(b.kind==='summary')return ['R07',{facts:signals,closure:'complete'}]
 if(b.kind==='recommend'&&Array.isArray(b.answers)&&b.answers.length===4&&complete({answers:b.answers})){
  const r={answers:b.answers,note:''},p=plan(lab,0,r)
  const pulse=prompts.map((q,j)=>q[0]+' '+q[r.answers[j]]).join(' ')
  if(p.next[2]==='#roles')return ['R08',{facts:{pulse},activity:'Смена инженера'}]
  return ['R09',{facts:{...signals,pulse,match:p.next[1],exercise:p.exercise},candidate:p.next[0],fixture:p.next[1]}]
 }
 throw Error()
}