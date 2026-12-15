import {safe} from './context.mjs'
import {assess} from '../web/src/course.ts'
import {economyCourse,practices,reflection,advice,completeReflection} from '../web/src/economy.ts'
export function economyContext(db,owner,b){
 const row=db.prepare('select data from vault where uid=?').get(owner)
 const p=JSON.parse(row.data).courses[b.attempt].state
 const c=JSON.parse(db.prepare('select data from releases join tickets using(id,v) where token=?').get(b.attempt).data)
 const i=b.step
 if(!Number.isInteger(i)||i<0||i>5||i>p.i)throw Error('course')
 const checked=j=>{
 if(c.settings?.minutes||c.settings?.attempts){
 const r=JSON.parse(db.prepare('select reply from stage_runs where ticket=? and step=?').get(b.attempt,j)?.reply||'null')
 if(r?.closed)return null
 if(!r||r.ok&&r.accepted.value!==p.answers[j].value)throw Error('review')
 }
 if(!p.reviews[j])throw Error('not checked')
 return assess(c.steps[j],p.answers[j])
 }
 if(!economyCourse(c)){
  const s=c.steps[i]
  if(b.kind==='review'&&s.tool==='memo'){
   const r=checked(i),a=p.answers[i]
   if(!r?.ok||!safe(a.note))throw Error('memo')
   return ['R03',{facts:{task:s.task,protocol:s.material,note:a.note,criterion:'Сравнить вывод с данными, проверить аргумент и конкретность следующего действия.'},criterion:'memo',result:'unknown'}]
  }
  if(p.i!==6)throw Error('incomplete')
  const works=c.steps.map((stage,j)=>checked(j)?.ok?'Зачтено: '+stage.artifact+'. '+stage.title+' '+(p.retries?.includes(j)?'После исправления.':'При первой проверке.'):'Только разбор.')
  if(b.kind==='summary'&&works.some(x=>x!=='Только разбор.'))return ['R07',{facts:{role:c.name,...Object.fromEntries(works.map((x,j)=>['E'+(j+1),x]))},closure:'complete'}]
  if(b.kind==='study'&&checked(i)?.ok)return ['R10',{facts:{skill:c.activity,work:works[i],catalog:'Выбери один подходящий школьный предмет и упражнение без ссылок.'},topic:s.title}]
  throw Error('kind')
 }
 const quizGap=j=>{
 const pulse=p.pulses?.[j]
 if(!pulse?.done)return
 const offset=pulse.round===2?2:0
 return c.steps[j].quiz?.slice(offset,offset+2).find((q,n)=>q.choices.includes(pulse.answers?.[n])&&q.key!==pulse.answers[n])
 }
 if(b.kind==='review'||b.kind==='quiz'){
 const s=c.steps[i],r=checked(i)
 if(!r)return ['R06',{facts:{example:s.why},origin:'colleague'}]
 if(b.kind==='quiz'){
 const q=quizGap(i)
 if(!r.ok||!q)throw Error('quiz')
 const response=p.pulses[i].answers[c.steps[i].quiz.indexOf(q)-(p.pulses[i].round||0)]
 return ['R05',{facts:{quiz:q.question+' Выбрано неверно: «'+response+'». Правильный вариант: «'+q.key+'». '+q.why},closed:'yes'}]
 }
 if(!r.ok){
 const j=r.marks.indexOf(false),cell=s.cells[j],value=JSON.parse(p.answers[i].value)[j]
 return ['R01',{facts:{task:s.task,check:'Проверь поле «'+cell.label+'». Ответ ученика — '+value+'. Значение не совпадает с условием.',rule:s.hint,detail:s.effect},field:cell.label}]
 }
 return ['R07',{facts:{role:'Экономист',task:s.task,check:s.why},closure:'step'}]
 }
 if(p.i!==6)throw Error('incomplete')
 const rows=c.steps.map((s,j)=>({own:!!checked(j)?.ok,retry:!!p.retries?.includes(j),quizGap:!!quizGap(j)}))
 const evidence=Object.fromEntries(rows.map((x,j)=>['E'+(j+1),x.own?practices[j][1]+(x.retry?' После исправления.':''):'Только разбор. Самостоятельной работы нет.']))
 if(!rows.some(x=>x.own))throw Error('empty')
 if(b.kind==='summary')return ['R07',{facts:{role:'Экономист',...evidence},closure:'complete'}]
 if(b.kind==='study'){
 if(!rows[i].own)throw Error('study')
 return ['R10',{facts:{skill:practices[i][3],work:evidence['E'+(i+1)],catalog:'Уточнить правила приёма на год поступления.'},topic:practices[i][0]}]
 }
 if(b.kind==='recommend'&&completeReflection(p.reflection)){
 const plan=advice(rows,p.reflection)
 const pulse=reflection.map((q,j)=>q[p.reflection[j]]).join('. ')
 if(plan.next[2]==='#roles')return ['R08',{facts:{pulse},activity:'Смена экономиста'}]
 return ['R09',{facts:{pulse,match:plan.reason,exercise:plan.exercise},candidate:plan.next[0],fixture:plan.reason}]
 }
 throw Error('kind')
}
export function consistentFeedback(key,ctx,text){
 if(key!=='R05'||!ctx.facts.quiz?.includes('Выбрано неверно'))return true
 return !/молодец|отличн|без ошибок|ты (?:всё |все )?(?:правильно|верно)|(?:выбрал|ответил|понял)[аи]? (?:правильно|верно)|(?:ответ|выбор) (?:верный|правильный)|^(?:верно|правильно)[!,.]/iu.test(text)
}
