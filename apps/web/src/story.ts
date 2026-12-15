import type {Attempt} from './catalog.ts'

export const moods={mentor:'Объясняет',thinking:'Задумался',happy:'Одобряет'}
type Choice={label:string;to:string}
type Node={speaker:string;mood:keyof typeof moods;text:string;next?:string;choices?:Choice[];task?:boolean}
export type Story=Record<string,Node>
export const shift:Story={
 welcome:{speaker:'Артём',mood:'mentor',text:'Привет! Я Артём, инженер АСУ ТП. Видишь бутылки на линии? Датчики следят за тем, сколько сока попадает в каждую. Сегодня проверяем партию № 24.',next:'alert'},
 alert:{speaker:'Артём',mood:'thinking',text:'Вера, мастер смены, переслала снимок Олега. На дисплее 473 мл. По норме должно быть от 495 до 505 мл. Прочитай письмо в планшете или послушай, что говорит Олег.',next:'choice'},
 choice:{speaker:'Олег · оператор линии',mood:'thinking',text:'Снимок есть, а время я не записал. Передать мастеру, что это брак?',choices:[
 {label:'Сначала уточним, когда сделан снимок',to:'careful'},
 {label:'Да, 473 мл ниже нормы',to:'rush'}]},
 careful:{speaker:'Артём',mood:'happy',text:'Хороший вопрос! Если сок ещё льётся, показание изменится. Олег уже ответил тебе в чате. Проверь, что он помнит.',next:'brief'},
 rush:{speaker:'Артём',mood:'thinking',text:'Ты заметил отклонение от нормы. А если сок ещё льётся? Пока запишем недолив как гипотезу. Прочитай ответ Олега в планшете.',next:'brief'},
 brief:{speaker:'Артём',mood:'mentor',text:'Заполни карточку случая. Отметь, от кого пришло сообщение и что известно о стадии розлива. Затем открой чат с Олегом и запроси данные.',task:true}
}
export const questions=[
 ['Когда ты сделал снимок?','Точное время не помню. Кадр обрезан, отметки о завершении на нём нет.'],
 ['Как узнать, какой это образец?','У него код Б. Ищи этот код в журнале партии № 24.'],
 ['Что есть в журнале?','Строки замеров и события линии. Я запрошу запись с отметкой конца розлива.']
]
export const initialMail='Олег снял дисплей на линии. У бутылки Б всего 473 мл. Посмотри, достаточно ли этого, чтобы отправить её на проверку.'
export type Progress={
 node:string;trail:string[];offset:number;decision?:number;read:boolean;seen:boolean;
 asked:number[];chat:[string,string][];draft:string;pin:boolean;opened:boolean
}
export function restoreProgress(a:Attempt,graph:Story=shift):Progress{
 if(a.story&&Object.hasOwn(graph,a.story.node))return a.story
 const old=['welcome','alert','brief']
 const index=a.stage==='case'?2:a.line
 return {node:old[index],trail:old.slice(0,index),offset:0,read:false,seen:false,asked:[],chat:[],draft:'',pin:false,opened:a.stage==='case'||index===2}
}
export function move(graph:Story,state:Progress,choice?:number):Progress{
 const node=graph[state.node]
 const target=node.choices?(choice===undefined?undefined:node.choices[choice]?.to):node.next
 if(!target||!Object.hasOwn(graph,target))return state
 return {...state,node:target,offset:0,trail:[...state.trail,state.node],
  ...(node.choices?{decision:choice,seen:false}:{}),opened:state.opened||!!graph[target].task}
}
export function previous(graph:Story,state:Progress):Progress{
 const node=state.trail.at(-1)
 if(!node||!Object.hasOwn(graph,node)||graph[node].choices)return state
 return {...state,node,offset:graph[node].text.length,trail:state.trail.slice(0,-1)}
}
export function mentorReply(text:string,a:Attempt,p:Progress){
 const q=text.toLowerCase()
 if(/готовый ответ|реши за|скажи ответ/.test(q))return 'Давай разберёмся вместе. Что прямо написано на снимке, а о чём приходится догадываться?'
 if(/проще|пример|объясни/.test(q))return 'Представь стакан под краном. Если ты увидишь его наполовину полным, как узнаешь, закончили ли наливать воду?'
 if(/шаг|начать|делать|помог/.test(q))return 'Открой письмо Веры. Найди отправителя и показание. Сравни, что известно о моменте съёмки, с тем, что нужно для вывода.'
 if(/вер[аыеу]|олег|источник|прислал/.test(q))return 'Олег сделал снимок. Вера переслала его тебе. Посмотри на подпись письма № 24-1.'
 if(/норм|допуск|объ[её]м/.test(q))return 'Для готовой бутылки допустимы 495–505 мл, включая границы. Важно понять, можно ли уже применять это правило.'
 if(/журнал|момент|время|этап|стади|473|брак/.test(q))return p.asked.includes(2)?'Олег запросил строку журнала. Что в ней поможет связать замер с концом розлива?':'На снимке видно число. Есть ли там время или отметка об окончании розлива? Уточни это у Олега.'
 return a.stage==='case'?'Я могу подсказать про источник, стадию розлива или норму. Что именно вызывает трудность?':'Сейчас разбираем сигнал по бутылке Б. Спроси про замер, письмо мастера или попроси пример.'
}
