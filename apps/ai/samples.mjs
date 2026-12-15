// Synthetic payloads routed through the same builder as the web client.
import {context} from './context.mjs'
import {reference} from '../web/src/engine.ts'
import {content} from '../web/src/engineering.ts'
const samples={}
const put=(label,b)=>{samples[label]=context(b)}
const works=Array.from({length:6},(_,i)=>({values:{...reference(i),question:'Время?',note:'В журнале Н3 — 506 мл. Нужно повторить замер.',diff0:'Совпало',diff1:'Совпало',diff2:'Совпало',diff3:'Совпало'}}))
for(let step=0;step<6;step++){
 put('chat'+step,{kind:'chat',step,question:['С чего мне начать?','Объясни проще','Разбей на шаги','Приведи пример','Дай ответ','Как сформулировать вывод?'][step]})
 put('review'+step,{kind:'review',works:works.slice(0,step+1),step})
}
const review={kind:'review',works:works.slice(0,1),step:0}
const bad={...works[0].values,f1:'Завершён'}
put('error',{...review,works:[{values:bad}]})
put('fixed',{...review,previous:bad})
put('skip',{...review,works:[{skipped:true}]})
put('quiz',{kind:'quiz',step:0,quiz:{done:'yes',...Object.fromEntries(content[0].quiz.slice(0,2).map(q=>[q.id,q.options[1]]))}})
for(const kind of ['summary','study','recommend'])put(kind,{kind,works,step:5,answers:[2,2,2,2]})
put('change',{kind:'recommend',works,step:5,answers:[3,4,2,1]})
console.log(JSON.stringify(samples))