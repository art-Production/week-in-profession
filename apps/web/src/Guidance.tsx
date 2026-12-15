import {appStorage} from './storage'
import {useState} from 'react'
import {ArrowRight} from 'lucide-react'
import {Button,Prose} from '@week/ui'
import {roles,questions,rank,validSurvey} from './content'
import {profiles} from './catalog'
import {changed} from './sync'
const key='week.survey.1'
type Survey={version:1;draft?:number[];last?:number[]}
function read():Survey{
 try{const x=JSON.parse(appStorage.getItem(key)||'null');if(validSurvey(x))return x}catch{}
 return {version:1}
}
const examples=['Проверь, в какой момент датчик показал 473 мл.','Сравни стоимость двух вариантов доставки.','Расспроси мастера о повторных записях.']
export function Guidance({close}:{close:()=>void}){
 const [state,set]=useState(read),[error,warn]=useState(false)
 const [prior,show]=useState(false)
 const result=prior||(!state.draft&&!!state.last)
 const answers=(result?state.last:state.draft)||[]
 const q=questions[answers.length]
 function save(draft:number[]){
 const next:Survey=draft.length===questions.length?{version:1,last:draft}:{...state,draft}
 set(next);show(false)
 try{appStorage.setItem(key,JSON.stringify(next));changed();warn(false)}catch{warn(true)}
 }
 const rows=rank(answers)
 return <div className="guidance">
 {error&&<p role="alert">Ответы не удалось сохранить. Можно закончить тест здесь.</p>}
 {result?<><h3>{!rows[0].votes?'Начни с любой задачи':rows[0].votes===rows[1]?.votes?'Тебя заинтересовали разные занятия':'С чего стоит начать'}</h3>
 <Prose>{rows[0].votes?'Подборка отражает твои интересы сейчас. Проба поможет понять, нравится ли сама работа.':'Ты пока не выбрал занятие. Сравни примеры и реши, что хочется попробовать.'}</Prose>
 {rows.map(({i,reasons})=><a key={i} href={'#roles/'+profiles[i].slug} className="option" onClick={close}><b>{roles[i].name} <ArrowRight size={16}/></b><small>{i===2?'Демо · интервью':'Стажировка · 6 заданий'}</small>{reasons.length>0&&<small>Твой выбор — {reasons.join(' · ')}</small>}{examples[i]}</a>)}
 {prior&&state.draft?<Button onClick={()=>show(false)}>Продолжить тест</Button>:<Button tone="quiet" onClick={()=>save([])}>Пройти ещё раз</Button>}
 </>:<><small>Ситуация {answers.length+1} из 3 · около минуты</small>
 <progress value={answers.length+1} max={3}/><h3 key={q.q} aria-live="polite">{q.q}</h3>
 <Prose>Выбирай то, что тебе самому хочется сделать. Здесь нет правильных ответов.</Prose>
 {[...q.a,'Пока не знаю'].map((a,i)=><button className="option" key={q.q+i} onClick={()=>save([...answers,i])}>{a}</button>)}
 {!!answers.length&&<Button tone="quiet" onClick={()=>save(answers.slice(0,-1))}>Назад</Button>}
 {state.last&&<Button tone="quiet" onClick={()=>show(true)}>Прошлый результат</Button>}</>}
 <a href="#roles" className="btn quiet" onClick={close}>Весь каталог</a></div>
}