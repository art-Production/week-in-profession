import {useState} from 'react'
import {GraduationCap,ExternalLink} from 'lucide-react'
import {account} from './sync'
const astu='https://astu.ru/Uploads/files/priem/new_priem/spo/kol_mest/plan_ksp.pdf'
const uni='https://www.spbstu.ru/abit/bachelor/entrance-test/the-list-of-entrance-examinations/'
const paths={
 economy:{college:'38.02.01 · Экономика и бухгалтерский учёт (по отраслям)',url:'https://www.fa.ru/chelyabinsk/applicants/spo/specialties/',source:'Финансовый университет, Челябинский филиал',degree:'38.03.01 · Экономика',choice:'обществознание или иностранный язык',practice:'Сравни учебные планы. Найди, где учат считать себестоимость и работать с электронными таблицами.',extra:'Попроси организаторов школьной ярмарки показать смету без личных данных. Какие расходы зависят от числа участников?'},
 control:{college:'15.02.10 · Мехатроника и робототехника (по отраслям)',url:astu,source:'АГТУ · план приёма СПО на 2026 год',degree:'15.03.04 · Автоматизация технологических процессов и производств',choice:'физика или информатика',practice:'В учебном плане посмотри, сколько времени отведено датчикам, системам управления и лабораторным работам.',extra:'На дне открытых дверей попроси показать учебный стенд. Узнай, как студенты проверяют показания датчиков.'},
 analysis:{college:'09.02.11 · Разработка и управление программным обеспечением',url:astu,source:'АГТУ · план приёма СПО на 2026 год',degree:'09.03.03 · Прикладная информатика',choice:'физика или информатика',practice:'Поищи в программе моделирование процессов, работу с требованиями и базы данных.',extra:'Расспроси школьного библиотекаря, как он отличает повторную заявку от новой. Запиши правило и попроси его проверить формулировку.'}
}
export function Education({role,grade=account?.profile?.grade}:{role:keyof typeof paths;grade?:number}){
 const x=paths[role]
 const [college,choose]=useState(!grade||grade<=9)
 return <section className="studyRoute">
 <h3><GraduationCap/> Где учиться дальше</h3>
 <div className="chips">{['После 9 класса · СПО','После 11 класса · Вуз'].map((t,j)=><button type="button" className={'btn '+(college===(j===0)?'primary':'white')} aria-pressed={college===(j===0)} key={j} onClick={()=>choose(!j)}>{t}</button>)}</div>
 <div className="reply" aria-live="polite"><b>{college?x.college:x.degree}</b>
 <p>{college?'Проверь, есть ли набор после 9 класса, как считают средний балл аттестата и нужны ли дополнительные испытания.':'Пример ЕГЭ для очного бакалавриата СПбПУ после школы — профильная математика, русский язык и на выбор '+x.choice+'.'}</p>
 <a href={college?x.url:uni} target="_blank" rel="noopener noreferrer">{college?x.source:'СПбПУ · перечень вступительных испытаний'} <ExternalLink size={15}/></a>
 <p>{x.practice}</p><small>Это пример смежного направления. Уточни условия для своего года поступления и выбранной программы на сайте приёмной комиссии.</small></div>
 <h3>Попробуй вне платформы</h3><p>{x.extra}</p></section>
}