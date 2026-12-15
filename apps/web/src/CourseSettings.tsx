import {defaults,conditions,type Settings} from './course'
export function CourseSettings({value=defaults,onChange}:{value?:Settings;onChange:(s:Settings)=>void}){
 const patch=(x:Partial<Settings>)=>onChange({...value,...x})
 return <section className="courseSettings">
 <h3>Условия прохождения</h3>
 <div className="studioPair">
 <label>Сложность<select value={value.level} onChange={e=>patch({level:e.target.value as Settings['level']})}><option value="basic">Базовая</option><option value="advanced">Повышенная</option></select></label>
 <label>Режим<select value={value.mode} onChange={e=>patch({mode:e.target.value as Settings['mode'],minutes:e.target.value==='challenge'&&!value.minutes?15:value.minutes})}><option value="practice">Тренировка</option><option value="challenge">На время</option></select></label></div>
 <div className="studioPair"><label>Минут на задание<select value={value.minutes} onChange={e=>patch({minutes:Number(e.target.value)})}>{Array.from({length:61},(_,i)=>i).filter(i=>i||value.mode==='practice').map(n=><option key={n} value={n}>{n||'Без таймера'}</option>)}</select></label>
 <label>Проверок на задание<select value={value.attempts} onChange={e=>patch({attempts:Number(e.target.value)})}>{[0,1,2,3,4,5].map(n=><option key={n} value={n}>{n||'Без ограничений'}</option>)}</select></label></div>
 <p>{value.level==='basic'?'Подсказка открыта сразу. Наставник объясняет ход работы по шагам.':'Подсказка свёрнута. Наставник предлагает обосновать решение и проверить исключения.'}</p>
 <small>{value.mode==='practice'?'Таймер только напоминает о времени.':'Отсчёт начинается с открытия задания и идёт даже при выходе.'} При исчерпании проверок или жёсткого лимита времени останется разбор. Для сертификата нужны шесть самостоятельных работ.</small>
 <p><b>{conditions(value)}</b></p></section>
}