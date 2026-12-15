import {template,original} from './templates.mjs'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
async function extract(ext,bytes){
 const message='Не удалось разобрать файл. Проверь формат, защиту и ограничения размера.'
 requireThat(['txt','pdf','docx','pptx'].includes(ext)&&bytes.length<=10*1024*1024,message)
 return new Promise((resolve,reject)=>{
  const child=spawn(process.env.PYTHON||'python',['-I','-X','utf8',fileURLToPath(new URL('./extract.py',import.meta.url)),ext],
   {windowsHide:true,timeout:30000,env:{PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,TEMP:process.env.TEMP},stdio:['pipe','pipe','ignore']})
  const chunks=[]
  const fail=()=>reject(Object.assign(Error(message),{status:400}))
  child.stdout.on('data',data=>chunks.push(data))
  child.on('error',fail).on('close',code=>{
   if(code!==0)return fail()
   try{resolve(JSON.parse(Buffer.concat(chunks).toString()))}catch{fail()}
  })
  child.stdin.on('error',fail)
  child.stdin.end(bytes)
 })
}
import {randomUUID} from 'node:crypto'
import {stageRules,authorBudget} from './limits.mjs'
import {validSettings,defaults} from '../web/src/course.ts'
import {statistics} from './insights.mjs'
import demo from './analyst-demo.json' with {type:'json'}
import {issues,assess,blank,tools,memoKey,studentText,familiar} from '../web/src/course.ts'
function requireThat(ok,msg='Некорректные данные',status=400){
 if(!ok)throw Object.assign(Error(msg),{status})
}
function clean(raw){
 const text=(x,max=2000)=>{
  requireThat(typeof x==='string'&&x.length<=max&&!/[\x00-\x08]/.test(x),'Проверь длину полей и формат файла')
  return x
 }
 requireThat(Array.isArray(raw?.steps)&&raw.steps.length>=1&&raw.steps.length<=6,'Допустимо от одного до шести этапов')
 const settings=raw.settings||defaults
 requireThat(validSettings(settings),'Проверь сложность, время и число проверок')
 const {minutes,attempts,mode,level}=settings
 return {settings:{minutes,attempts,mode,level},name:text(raw.name,70),area:text(raw.area,60),activity:text(raw.activity,60),brief:text(raw.brief),source:text(raw.source,10000),final:text(raw.final),
  steps:raw.steps.map(s=>{
   requireThat(Object.hasOwn(tools,s.tool)&&['mentor','thinking','happy'].includes(s.mood)&&Array.isArray(s.options)&&s.options.length>=2&&s.options.length<=6)
   const sheet={}
   if(s.dialogue){
    requireThat(Array.isArray(s.dialogue)&&s.dialogue.length<=8)
    sheet.dialogue=s.dialogue.map(x=>({question:text(x.question,300),reply:text(x.reply,600)}))
   }
   if(s.tool==='sheet'){
    requireThat(Array.isArray(s.cells)&&s.cells.length<=12&&Array.isArray(s.quiz||[])&&(s.quiz||[]).length<=4)
    function choices(v){
     requireThat(Array.isArray(v)&&v.length<=6)
     return v.map(t=>text(t,100))
    }
    sheet.cells=s.cells.map(f=>({label:text(f.label,150),choices:choices(f.choices),key:text(f.key,100)}))
    sheet.pulse=text(s.pulse||'')
    sheet.quiz=(s.quiz||[]).map(q=>({question:text(q.question),choices:choices(q.choices),key:text(q.key,100),why:text(q.why)}))
   }
   return {...sheet,...Object.fromEntries(Object.keys(blank()).map(k=>[k,k==='options'?s.options.map(t=>text(t,350)):text(s[k])]))}
  })}
}
function card(id,version,c){
 const {name,area,activity,brief}=c
 return {id,version,name,area,activity,brief,route:c.steps.map(s=>s.title),settings:c.settings||defaults}
}
function lesson(id,v,c){
 return {...card(id,v,c),final:c.final,steps:c.steps.map((stage,index)=>{
  const {answer,why,effect,quiz,cells,...visible}=stage
  const key=memoKey(stage)
  return studentText({...visible,...(key?{responseUnit:key.unit,options:[]}:{}),cells:cells?.map(({label,choices})=>({label,choices}))},index)
 })}
}
export function studio(db,adapter,enabled,dev=false){
 db.exec(`CREATE TABLE IF NOT EXISTS courses(id TEXT PRIMARY KEY,doc TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS releases(id TEXT,v INTEGER,data TEXT,PRIMARY KEY(id,v));
 CREATE TABLE IF NOT EXISTS tickets(token TEXT PRIMARY KEY,id TEXT,v INTEGER);
 CREATE TABLE IF NOT EXISTS revisions(id TEXT,rev INTEGER,data TEXT,PRIMARY KEY(id,rev));
 CREATE TABLE IF NOT EXISTS proposals(token TEXT PRIMARY KEY,id TEXT,rev INTEGER,payload TEXT);`)
 db.exec('CREATE TABLE IF NOT EXISTS demo_owners(course TEXT PRIMARY KEY,owner TEXT NOT NULL); CREATE INDEX IF NOT EXISTS demo_author ON demo_owners(owner)')
 db.exec('CREATE TABLE IF NOT EXISTS demo_examples(course TEXT PRIMARY KEY)')
 const get=id=>JSON.parse(db.prepare('SELECT doc FROM courses WHERE id=?').get(id)?.doc||'null')
 const list=()=>db.prepare('SELECT doc FROM courses ORDER BY rowid DESC').all().map(row=>JSON.parse(row.doc))
 const release=(id,v)=>JSON.parse(db.prepare('SELECT data FROM releases WHERE id=? AND v=?').get(id,v)?.data||'null')
 const checkStage=stageRules(db)
 const pending=new Set()
 async function generate(c,op,index,budget,full=false){
  requireThat(enabled,'Ключ GigaChat не настроен')
  requireThat(c.name.trim()&&c.source.trim()&&c.brief.trim(),'Заполни профессию, описание и источник')
  requireThat(!/@|https?:|(?:\d[ ()+-]*){10}/i.test(c.source+c.brief+c.name),'Удали контакты и ссылки перед отправкой')
  requireThat(!pending.size,'Уже идёт генерация. Дождись завершения.',409)
  pending.add(true)
  try{
   const call=async(key,ctx)=>{
    const cfg=c.settings||defaults
    if(key!=='G15')ctx.facts={...ctx.facts,teaching:cfg.level==='advanced'?'Повышенный уровень. Предложи самостоятельно обосновать решение и проверить исключение.':'Базовый уровень. Объясни термины простыми словами и разбей задачу на шаги.'}
    const r=await budget.call(adapter,key,ctx)
    requireThat(r.value&&!r.error,'GigaChat не вернул проверенный фрагмент ('+key+'). Черновик сохранён.',502)
    return r.value
   }
   const economy=c.source===Object.values(original.brief.facts).join(' ')&&c.name==='Экономист'
   const facts=economy?original.brief.facts:{order:c.brief,material:c.source}
   if(op==='plan'){
    const plan=await call('G03',{facts,allowed:['form','table','memo'],role:economy?'экономист':c.name,time:c.settings?.minutes?c.settings.minutes+' мин на этап':'15–20 минут на этап'})
    return {final:plan.final,steps:plan.steps.map(s=>({title:s.action,artifact:s.output,tool:({form:'choice',table:'number',memo:'memo'})[s.tool]}))}
   }
   const s=c.steps[index]
   requireThat(!/@|https?:|(?:\d[ ()+-]*){10}/i.test([s?.title,s?.artifact,s?.material,s?.line].join(' ')),'Удали контакты и ссылки перед отправкой')
   requireThat(s&&s.title.trim()&&s.artifact.trim(),'Сначала назови этап и результат')
   if(op==='hints'||op==='question'){
    const method={method:s.material||c.source,goal:s.title,task:s.task||s.title}
    requireThat(!/@|https?:|(?:\d[ ()+-]*){10}/i.test(JSON.stringify(method)),'Удали контакты и ссылки перед отправкой')
    if(op==='hints'){
     const v=await call('G11',{facts:method,step:'Э'+(index+1)})
     return {hint:[v.question,...v.steps,v.example].filter(Boolean).join(' ')}
    }
    const v=await call('G12',{facts:method,excluded:[]})
    return {tool:'choice',options:v.options,answer:v.correct,why:v.why,task:v.question}
   }
   if(op==='shorten'){
    requireThat(s.line.trim(),'Добавь реплику')
    const r=await call('G15',{facts:{line:s.line},allowedField:'E'+(index+1)+'.line'})
    requireThat(r.value.trim()&&r.value.length<s.line.length&&String(r.value.match(/\d+/g))===String(s.line.match(/\d+/g)),'Правка меняет порядок чисел или не сокращает текст')
    return {line:r.value}
   }
   requireThat(op==='scene')
   const sceneFacts={order:c.brief,role:c.name,action:s.title,output:s.artifact,material:s.material||c.source}
   requireThat(!economy||index>=4||!Object.values(sceneFacts).some(x=>x.includes('360')),'Новый объём доступен только с пятого этапа')
   if(!economy&&(full||(!s.answer&&!s.task&&s.tool!=='sheet'))){
    const previous=c.steps.slice(0,index).filter(t=>t.tool==='number'&&t.answer).map(t=>t.title+' '+t.answer+' '+t.unit)
    const source=[c.source,...previous].join('\n')
    sceneFacts.material=source
    const section=c.source.match(new RegExp('(?:^|\\s)Этап\\s+'+(index+1)+'[.:)]\\s*(.*?)(?=\\s+Этап\\s+\\d+[.:)]|$)','is'))?.[1]
    if(section)sceneFacts.focus=section
    const timing=deliveryTimes(c.source,section||s.title)
    if(timing)sceneFacts.timing=timing
    const action=section||s.title
    const calc=!/время|опоздани|прибыт|опозда|обосну|сообщи|записк/i.test(action)&&/счита|счёт|вычисл|подсчит|найди (?:число|сумму|массу|стоимость|необходимое число)/i.test(action)
    const tool=calc?'table':s.tool==='memo'||/обосну|записк|сообщи/i.test(action)?'memo':'form'
    const r=await call('G16',{facts:sceneFacts,step:'Э'+(index+1),tool})
    const draft=generatedTask(r,index,source)
    if(section&&section.length<650&&!draft.material.includes(section)){
     const facts=section.split(/(?<=[.!?])\s+/).filter(t=>!/^([А-Яа-яё]+и|рассчитай|выбери|проверь|определи|сообщи|найди)\s/i.test(t))
     const missing=facts.filter(t=>t.match(/\d+/g)?.some(n=>!draft.material.match(/\d+/g)?.includes(n)))
     if(missing.length&&draft.material.length+section.length<1999)draft.material=missing.join(' ')+'\n'+draft.material
    }
    return draft
   }
   const r=await call('G05',{facts:sceneFacts,step:'Э'+(index+1),tool:s.tool==='number'?'table':s.tool==='memo'?'memo':'form'})
   return {line:r.line,lesson:r.intro,task:r.task}
  }finally{pending.clear()}
 }
 async function run(req,b,owner){
  const own=id=>!owner||!!db.prepare('SELECT 1 FROM demo_owners WHERE course=? AND owner=?').get(id,owner)
  const example=id=>!!owner&&!!db.prepare('SELECT 1 FROM demo_examples WHERE course=?').get(id)
  const visible=id=>own(id)||!db.prepare('SELECT 1 FROM demo_owners WHERE course=?').get(id)
  const drafts=()=>owner?db.prepare('SELECT doc FROM courses JOIN demo_owners ON course=id WHERE owner=? ORDER BY courses.rowid DESC').all(owner).map(r=>JSON.parse(r.doc)):list()
  const {op,id,rev,index,role}=b
  if(op==='demo')return lesson(demo.id,demo.version,demo.data)
  if(op==='demoAnswer')return assess(demo.data.steps[0],b.answer)
  if(op==='catalog')return list().filter(x=>x.live&&visible(x.id)).map(x=>card(x.id,x.live,release(x.id,x.live)))
  if(op==='start'){
   const v=visible(id)&&get(id)?.live
   requireThat(v&&v===b.version,'Публикация изменилась. Обнови каталог.',409)
   const ticket=randomUUID()
   db.prepare('INSERT INTO tickets VALUES(?,?,?)').run(ticket,id,v)
   return {ticket,course:lesson(id,v,release(id,v))}
  }
  if(op==='resume'||op==='answer'||op==='begin'){
   const t=db.prepare('SELECT * FROM tickets WHERE token=?').get(b.ticket)
   requireThat(t&&visible(t.id),'Попытка не найдена',404)
   const c=release(t.id,t.v)
   if(op==='resume')return lesson(t.id,t.v,c)
   return checkStage(b,c)
  }
  const local=dev&&/^127\.0\.0\.1(:\d+)?$|^localhost(:\d+)?$/.test(req.headers.host)&&['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)
  const keys={author:process.env.STUDIO_AUTHOR,reviewer:process.env.STUDIO_REVIEWER,publisher:process.env.STUDIO_PUBLISHER}
  requireThat(Object.hasOwn(keys,role)&&(owner||(keys[role]?keys[role]===req.headers['x-studio-key']:local)),'Нужен ключ выбранной роли',403)
  if(op==='budget'){requireThat(role==='author','Нужна роль автора',403);return {...authorBudget(db,keys.author).status(),enabled}}
  if(op==='statistics')return statistics(db,b,Date.now(),owner)
  if(op==='extract'){
   requireThat(role==='author'&&typeof b.content==='string','Импорт доступен автору',403)
   return extract(b.ext,Buffer.from(b.content,'base64'))
  }
  if(op==='list'){
   const examples=owner?db.prepare('SELECT doc FROM courses JOIN demo_examples ON course=id ORDER BY courses.rowid').all().map(row=>JSON.parse(row.doc)):[]
   return [...examples,...drafts()].map(({id,rev,live,approved,data})=>({id,rev,live,approved,name:data.name,...(example(id)?{example:true}:{})}))
  }
  const creating=op==='create'
  if(owner){
   if(creating)requireThat(drafts().length<12,'В демоверсии можно создать до 12 стажировок.',429)
   else requireThat(own(id)||example(id),'Черновик не найден',404)
  }
  const x=creating?{id:randomUUID(),rev:0,log:[],versions:[],live:0}:get(id)
  requireThat(x,'Черновик не найден',404)
  if(op==='get')return x
  requireThat(creating||x.rev===rev,'Версия изменилась. Открой актуальный черновик.',409)
  const need=r=>requireThat(role===r,'Переключись на соответствующую роль',403)
  if(op==='revision'){
   const r=db.prepare('SELECT data FROM revisions WHERE id=? AND rev=?').get(id,b.version)
   requireThat(r,'Редакция не найдена',404)
   return JSON.parse(r.data)
  }
  if(op==='generate'){
   need('author')
   requireThat(['week','plan','scene','shorten','hints','question'].includes(b.mode),'Неизвестный режим')
   const budget=authorBudget(db,keys.author).reserve(b.mode==='week'?7:1)
   try{
   let patch
   if(b.mode==='week'){
    const plan=await generate(x.data,'plan',0,budget)
    const base=template('economy')
    const preset=x.data.name===base.name&&x.data.source===base.source
    const temp={...x.data,steps:plan.steps.map((s,i)=>preset?{...base.steps[i],line:'',lesson:''}:{...blank(),...s})}
    for(const [j,stage] of temp.steps.entries()){
     try{
      const scene=await generate(temp,'scene',j,budget,true)
      if(preset){
       stage.line=scene.line;stage.lesson=scene.lesson
      }else Object.assign(stage,scene)
     }catch(e){stage.generationError=e.status?e.message:"Не удалось подготовить задание"}
    }
    patch={final:plan.final,steps:temp.steps,plan,preset}
   }else patch=await generate(x.data,b.mode,index,budget)
   requireThat(get(id).rev===rev,'Черновик изменился во время генерации. Открой актуальную версию.',409)
   const token=randomUUID()
   db.prepare('INSERT INTO proposals VALUES(?,?,?,?)').run(token,id,rev,JSON.stringify({patch,index,mode:b.mode,source:x.data.source}))
   return {patch,token}
   }finally{budget.close()}
  }
  if(op==='previewAnswer')return assess(x.data.steps[index],b.answer)
  let detail=''
  if(creating||op==='save'||op==='restore'){
   need('author')
   const next=clean(creating&&b.template?template(b.template):op==='restore'?JSON.parse(db.prepare('SELECT data FROM revisions WHERE id=? AND rev=?').get(id,b.version)?.data||'null'):b.data)
   if(creating&&b.template==='economy')detail=original
   if(b.token){
    const proposal=db.prepare('SELECT payload FROM proposals WHERE token=? AND id=? AND rev=?').get(b.token,id,rev)
    requireThat(proposal,'Предложение устарело')
    detail=JSON.parse(proposal.payload)
   }else if(b.origin&&creating)detail='Импортированный черновик'
   x.data=next;x.rev++;x.proof=null;x.approved=null
   db.prepare('INSERT INTO revisions VALUES(?,?,?)').run(x.id,x.rev,JSON.stringify(next))
  }else if(op==='proof'){
   requireThat(!issues(x.data).length&&b.answers.length===6&&x.data.steps.every((s,i)=>assess(s,b.answers[i]).ok),'Пройди все этапы с верными решениями')
   x.proof={rev,at:Date.now(),answers:b.answers.map(({value,note})=>({value,note}))}
  }else if(op==='approve'){
   need('reviewer')
   requireThat(x.proof?.rev===rev&&!issues(x.data).length&&b.confirm===true,'Нужен успешный прогон и сверка источников')
   x.approved=rev
  }else if(op==='publish'){
   need('publisher')
   requireThat(x.proof?.rev===rev&&x.approved===rev&&!issues(x.data).length&&x.live!==rev,'Нет утверждения этой редакции или версия уже выпущена')
   db.prepare('INSERT OR IGNORE INTO releases VALUES(?,?,?)').run(id,rev,JSON.stringify(x.data))
   if(!x.versions.includes(rev))x.versions.push(rev)
   x.live=rev
  }else if(op==='withdraw'){
   need('publisher');requireThat(x.live);x.live=0
  }else requireThat(false)
  x.log.unshift({at:Date.now(),op,role,rev:x.rev,detail})
  if(owner&&creating)db.prepare('INSERT INTO demo_owners VALUES(?,?)').run(x.id,owner)
  db.prepare('INSERT OR REPLACE INTO courses VALUES(?,?)').run(x.id,JSON.stringify(x))
  return x
 }
 return async(req,res,send,fail,owner=null)=>{
  try{
   requireThat(req.method==='POST'&&req.headers['content-type']?.startsWith('application/json'))
   const chunks=[];let n=0
   for await(const part of req){n+=part.length;requireThat(n<=(req.headers['x-week-file']==='1'?14000000:300000),'Слишком большой документ');chunks.push(part)}
   send(await run(req,JSON.parse(Buffer.concat(chunks).toString()),owner))
  }catch(e){fail(e.status?e.message:'Проверь формат и заполнение полей',e.status||400)}
 }
}
export function generatedTask(r,index,source){
 const {kind:tool,unit,task,line,intro:lesson,material,hint,why,effect}=r
 requireThat(['choice','memo','number'].includes(tool)&&[task,line,lesson,material,hint,why,effect,r.solution].every(x=>x?.trim()),'Неполное задание')
 let answer=r.solution.trim(),options=['',''],explanation=why
 if(tool==='number'){
  const formula=answer.replaceAll(',','.').replace(/[×х]/g,'*').replace('÷','/').replace('−','-')
  requireThat(/^\d+(?:\.\d+)?(?:\s*[-+*/]\s*\d+(?:\.\d+)?){1,5}$/.test(formula)&&unit?.trim(),'Проверь формулу и единицы')
  const operands=formula.split(/[-+*/]/).map(Number)
  for(const body of [source,material]){
   const nums=Array.from(body.replaceAll(',','.').matchAll(/\d+(?:\.\d+)?/g),x=>Number(x[0]))
   requireThat(operands.every(n=>nums.includes(n)),'Для расчёта не хватает данных в материале')
  }
  // Accumulate products before addition, never execute model text.
  let sum=0,term=operands[0]
  for(const [j,op] of formula.match(/[-+*/]/g).entries()){
   const next=operands[j+1]
   if(op==='*')term*=next
   else if(op==='/')term/=next
   else {sum+=term;term=op==='+'?next:-next}
  }
  const value=sum+term
  requireThat(Number.isFinite(value)&&Math.abs(value)<1e10&&Math.abs(Number(value.toFixed(4))-value)<1e-8,'Уточни точность расчёта')
  answer=String(Number(value.toFixed(4)))
  explanation=why+' '+formula+' = '+answer+' '+unit
 }else{
  const other=r.alternative?.trim()
  requireThat(other&&other.toLowerCase()!==answer.toLowerCase()&&Math.max(other.length,answer.length)<=350,'Нужны два разных варианта')
  options=index%2?[other,answer]:[answer,other]
 }
 const informal=t=>t.replace(/(?<![а-яё])((?:определ|вычисл|сравн|уточн|проверь|покаж|укаж|найд|выбер|заполн|объясн|оцен|реш|напиш|рассчита|посчита|провед|состав|посмотр)(?:и|й|ь)?|проверь)те(?![а-яё])/gi,'$1')
 requireThat([task,line,lesson,material,hint,explanation,effect,unit||''].every(t=>t.length<=2000),'Сократи материалы этапа')
 return {tool,unit:tool==='number'?unit:'',task:informal(task),line:informal(line),lesson:informal(lesson),material,hint:familiar(hint),why:familiar(explanation),effect:familiar(effect),answer,options}
}

// Only derive a single same-day route with an explicit arrival window.
export function deliveryTimes(source,action){
 if(!/задерж|опоздан|окн[оуеа]|время|прибыт/i.test(action))return ''
 const routes=[...source.matchAll(/выезжает в (\d\d?):(\d\d)[, ]+едет (\d+) минут/gi)]
 const windows=[...source.matchAll(/с (\d\d?):(\d\d) до (\d\d?):(\d\d)/gi)]
 const delays=[...source.matchAll(/задержка на (\d+) минут/gi)]
 if(routes.length!==1||windows.length!==1||delays.length>1)return ''
 const [,h,m,d]=routes[0], [,ah,am,bh,bm]=windows[0]
 if([h,ah,bh].some(x=>Number(x)>23)||[m,am,bm].some(x=>Number(x)>59))return ''
 const start=Number(h)*60+Number(m),end=Number(bh)*60+Number(bm)
 const arrival=start+Number(d),late=arrival+Number(delays[0]?.[1]||0)
 if(late>=1440||end<=Number(ah)*60+Number(am))return ''
 const time=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
 let result='Расчёт для проверки. Прибытие '+time(arrival)+'.'
 if(delays.length&&/задерж|опоздан/i.test(action))result+=' С задержкой '+time(late)+'. Опоздание относительно конца окна в минутах — '+Math.max(0,late-end)+'.'
 return result
}
