import type {Progress} from './CoursePlayer'
import type {Published} from './course'
import {Education} from './Education'

export function GenericReport({course,p,save}:{course:Published;p:Progress;save:(v:Partial<Progress>)=>void}){
 const names=course.steps.map(x=>x.title)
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
 const role=liked?.tool==='number'||liked?.tool==='sheet'?'economy':liked?.tool==='choice'?'control':'analysis'
 const done=names.filter((_,j)=>p.reviews[j]?.ok)
 return <section><h2>Что получилось</h2>
 <p>{done.length?'Самостоятельно выполнено '+done.length+' из '+names.length+'. '+done.join(' · '):'Ты познакомился с задачами по разборам. Попробуй решить одну самостоятельно.'}</p>
 <h3>Твои впечатления</h3>
 {questions.map(([label,...options],i)=><label key={label}>{label}
 <select value={picks[i]} onChange={e=>{
  const next=picks.map((v,k)=>i===k?Number(e.target.value):v)
  save(next.every(Boolean)?{reflection:next,reflectionDraft:undefined}:{reflectionDraft:next,reflection:undefined})
 }}><option value={0}>Выбери ответ</option>{options.map((v,k)=><option key={k} value={k+1}>{v}</option>)}</select></label>)}
 <label>{course.final}<textarea placeholder="Заметка для себя (по желанию)" value={p.interest} aria-label="Итоговая рефлексия" maxLength={400} onChange={e=>save({interest:e.target.value})}/></label>
 {picks.every(Boolean)&&<article className="reply"><h3>Следующий шаг</h3>
 {picks[0]!==3&&<p>{difficult?'Вернись к заданию':'Попробуй изменить условия задания'} «{target.title}». {['','Реши его ещё раз без подсказки и сравни результаты.','Прочитай разбор, затем закрой его и повтори решение.','Попроси наставника разобрать первый шаг на похожем примере.'][picks[3]]}</p>}
 <p>{liked?'Тебе интересно задание «'+liked.title+'». ':'Для сравнения попробуй другую задачу. '}{role==='economy'?'У экономиста тоже нужно проверять расчёты.':role==='control'?'Инженер принимает решения по показаниям датчиков.':'Аналитик выясняет, что нужно заказчику, и описывает решение.'}</p>
 <a href={'#roles/'+role}>Открыть профессию · {{analysis:'Системный аналитик',economy:'Экономист',control:'Инженер АСУ ТП'}[role]}</a>
 <Education role={role} grade={p.grade}/></article>}
 </section>
}
