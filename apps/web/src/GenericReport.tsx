import {EconomyAI} from './EconomyReport'
import type {Progress} from './CoursePlayer'
import {heading,type Published} from './course'
import {Education} from './Education'

export function GenericReport({course,p,save,ticket}:{course:Published;ticket:string;p:Progress;save:(v:Partial<Progress>)=>void}){
 const names=course.steps.map(x=>heading(x.title))
 const questions=[
  ['Хочешь продолжить в этой профессии?','Да','Пока не знаю','Хочу сменить направление'],
  ['Какое задание хочется повторить?',...names,'Пока ни одно'],
  ['Где было сложнее всего?',...names,'Всё было понятно'],
  ['Как тебе удобнее учиться?','Самостоятельно','По примеру','С наставником']
 ]
 const picks=p.reflectionDraft||p.reflection||[0,0,0,0]
 const liked=course.steps[picks[1]-1]
 const difficult=course.steps[picks[2]-1]||course.steps.find((_,j)=>!p.reviews[j]?.ok)
 const target=difficult||liked||course.steps[0]
 const focus=liked||target
 const skill=(s:typeof focus)=>{
  if(s.responseUnit||s.tool==='memo')return ['Аргументация','Сформулируй вывод для коллеги и подкрепи его конкретным фактом.','Русский язык · аргументация']
  if(s.tool==='number')return ['Расчёт','Измени одно исходное число, сохрани единицы и проверь результат обратным действием.','Математика · зависимости величин']
  if(s.tool==='sheet')return ['Анализ таблицы','Сверь данные по строкам и проверь, где меняется итог.','Информатика · таблицы']
  if(s.tool==='interview')return ['Уточнение требований','Составь два вопроса, которые помогут отличить факт от предположения.','Русский язык · диалог']
  return ['Сравнение условий','Выпиши все ограничения и объясни, какое из них исключает другой вариант.','Информатика · логические условия']
 }
 const role=focus.tool==='number'||focus.tool==='sheet'?'economy':focus.tool==='choice'?'control':'analysis'
 const retried=p.retries||[]
 const done=names.filter((_,j)=>p.reviews[j]?.ok)
 return <section><h2>Что получилось</h2>
 <p>{done.length?'Самостоятельно выполнено '+done.length+' из '+names.length+'. '+done.join(' · '):'Ты познакомился с задачами по разборам. Попробуй решить одну самостоятельно.'}</p>
 <details><summary>Навыки по заданиям</summary>{course.steps.map((step,j)=><article key={j}>
 <h4>{step.artifact} · {skill(step)[0]}</h4>
 <p>{!p.reviews[j]?.ok?'По разбору':retried.includes(j)?'После исправления':'Самостоятельно'}. {skill(step)[2]}</p>
 <p>{skill(step)[1]}</p></article>)}</details>
 {course.steps.length===6&&done.length>0&&<EconomyAI ticket={ticket} step={5} kind="summary"/>}
 <h3>Твои впечатления</h3>
 {questions.map(([label,...options],i)=><label key={label}>{label}
 <select value={picks[i]} onChange={e=>{
  const next=picks.map((v,k)=>i===k?Number(e.target.value):v)
  save(next.every(Boolean)?{reflection:next,reflectionDraft:undefined}:{reflectionDraft:next,reflection:undefined})
 }}><option value={0}>Выбери ответ</option>{options.map((v,k)=><option key={k} value={k+1}>{v}</option>)}</select></label>)}
 <label>{course.final}<textarea placeholder="Заметка для себя (по желанию)" value={p.interest} aria-label="Итоговая рефлексия" maxLength={400} onChange={e=>save({interest:e.target.value})}/></label>
 {picks.every(Boolean)&&<article className="reply"><h3>Следующий шаг</h3>
 <p>{['','Чтобы углубиться в профессию, попробуй новую версию знакомой задачи.','Чтобы определиться, сравни впечатления от двух разных видов работы.','Попробуй другой вид работы и сравни, что тебе понравилось больше.'][picks[0]]}</p>
 <p><b>{skill(target)[2]}</b> · {skill(target)[1]}</p>
 {difficult&&<p>Для тренировки возьми «{heading(target.artifact)}». {target.hint}</p>}
 {picks[0]!==3&&<p>{difficult?'Вернись к заданию':'Попробуй изменить условия задания'} «{heading(target.title)}». {['','Реши его ещё раз без подсказки и сравни результаты.','Прочитай разбор, затем закрой его и повтори решение.','Попроси наставника разобрать первый шаг на похожем примере.'][picks[3]]}</p>}
 <p>{liked?'Тебе интересно задание «'+heading(liked.title)+'». ':'Для сравнения попробуй другую задачу. '}{role==='economy'?'У экономиста тоже нужно проверять расчёты.':role==='control'?'Инженер принимает решения по показаниям датчиков.':'Аналитик выясняет, что нужно заказчику, и описывает решение.'}</p>
 <a href={'#roles/'+role}>Открыть профессию · {{analysis:'Системный аналитик',economy:'Экономист',control:'Инженер АСУ ТП'}[role]}</a>
 {course.steps.length===6&&p.reviews[course.steps.indexOf(target)]?.ok&&<EconomyAI key={target.title} ticket={ticket} step={course.steps.indexOf(target)} kind="study"/>}
 <Education role={role} grade={p.grade}/></article>}
 </section>
}
