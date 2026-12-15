import {windowFor} from './course'
import {jsPDF} from 'jspdf'
import regular from '../../../packages/ui/src/fonts/Geologica_Auto-Regular.ttf?url'
import bold from '../../../packages/ui/src/fonts/Comfortaa-Bold.ttf?url'
import {reference,runRule,ruleFor,trial,type Lab} from './engine'
import type {Attempt} from './catalog'
import {report} from './results'

async function documentFor(role:string,generic=false){
 const pdf=new jsPDF({unit:'pt',format:'a4',compress:true,putOnlyUsedFonts:true})
 async function font(url:string,name:string){
  const res=await fetch(url)
  if(!res.ok)throw Error('font')
  const bytes=new Uint8Array(await res.arrayBuffer())
  let raw=''
  for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192))
  pdf.addFileToVFS(name+'.ttf',btoa(raw))
  pdf.addFont(name+'.ttf',name,'normal')
 }
 await Promise.all([font(regular,'body'),font(bold,'title')])
 const ink='#291849',purple='#503190'
 const clean=(s:string)=>s.replace(/[^\u0020-\u007e\u00a0-\u04ff\u2000-\u206f№₽→≤≥\n]/gu,' ').replace(/\s+/g,' ').trim()
 let y=0
 function page(title:string){
  if(y)pdf.addPage()
  pdf.setFillColor(ink).rect(0,0,596,124,'F')
  pdf.setTextColor('#D0F652').setFont('body').setFontSize(11).text(generic?'НЕДЕЛЯ В ПРОФЕССИИ     /     ПОРТФОЛИО': 'НЕДЕЛЯ В ПРОФЕССИИ     /     ЗАВОД НАПИТКОВ     /     ПАРТИЯ № 24',40,40)
  pdf.setFont('title').setFontSize(24).setTextColor('#ffffff').text(title,40,87)
  pdf.setTextColor(purple).setFont('body').setFontSize(10).text(''+role+'    /    Учебная работа',40,810)
  pdf.text(String(pdf.getNumberOfPages()).padStart(2,'0'),552,810,{align:'right'})
  y=160
 }
 function text(s:string,heading=false){
  const size=heading?15:12
  const lines=pdf.setFont(heading?'title':'body').setFontSize(size).splitTextToSize(clean(s),509) as string[]
  for(const line of lines){
   if(y>(heading?740:775))page('Продолжение работы')
   pdf.setFont(heading?'title':'body').setFontSize(size).setTextColor(heading?purple:ink).text(line,40,y)
   y+=size+6
  }
  y+=8
 }
 return {pdf,page,text,clean,purple,position:()=>y,advance:(amount:number)=>{y+=amount}}
}
export async function economyPortfolio(name:string,course:import('./course').Published,answers:string[][],reviews:string[],independent=course.steps.map(()=>true)){
 const {pdf,page,text}=await documentFor('Экономист')
 page('Портфолио экономиста')
 text(name,true)
 text('Отдел закупок   /   Учебная стажировка   /   Версия '+course.version)
 text('Задача смены',true)
 text(course.brief)
 if(independent.every(Boolean)){
 text('Сравнение поставщиков',true)
 const order=[[600,answers[2][0],answers[2][2]],[360,answers[4][0],answers[4][1]]]
 order.forEach(([count,a,b])=>{
  text(count+' коробок     /     А — '+a+' руб.     /     Б — '+b+' руб.')
 })
 text('Результат',true)
 text('При заказе 600 коробок выбираю поставщика '+answers[3][0]+'. Экономия — '+answers[3][1]+' руб. После изменения объёма до 360 коробок выбираю поставщика '+answers[4][2]+'. Экономия — '+answers[4][3]+' руб.')
 text('Граница равных расходов — '+answers[5][0]+' коробок. Оба предложения стоят по '+answers[5][1]+' руб.')
 }else{
 text('Самостоятельные работы',true)
 text('Включено работ — '+independent.filter(Boolean).length+' из '+course.steps.length+'. Этапы, пройденные по разбору, не включены.')
 course.steps.forEach((s,i)=>{if(independent[i])text(s.artifact)})
 }
 course.steps.forEach((s,i)=>{
  if(!independent[i])return
  page('0'+(i+1)+'   /   '+s.title)
  text(s.artifact,true)
  text(s.task)
  text('Условия',true)
  text(s.material.replaceAll(';',' · '))
  text('Моё решение',true)
  s.cells?.forEach((cell,j)=>text(cell.label+'   /   '+answers[i][j]))
  text('Разбор',true)
  text(reviews[i])
 })
 pdf.save('economist-24.pdf')
}
export async function portfolio(a:Attempt,lab:Lab){
 const {pdf,page,text,clean,purple,position,advance}=await documentFor('Инженер АСУ ТП')
 const rows=report(lab)
 page('Портфолио инженера АСУ ТП')
 text(clean(a.name)||'Стажёр',true)
 text('Сложность · '+a.level+'     /     Самостоятельных работ · '+rows.filter(r=>!r.skipped).length+' из 6')
 text('Задача смены',true)
 text('На снимке датчика видно 473 мл при норме от 495 до 505 мл. Нужно выяснить, когда сделан замер, исключить повторы и проверить правило отбора на данных другой смены.')
 text('Ход работы',true)
 rows.forEach((r,i)=>text((i+1)+'. '+r.title+' — '+(r.skipped?'пропущено':r.miss?'есть замечания':r.fixed?'исправлено':'проверено')))
 text('Что дальше',true)
 text(rows.find(r=>r.miss)?.practice||rows.find(r=>r.skipped)?.practice||'Проверить правило на новом наборе данных и объяснить, как отличить повтор сообщения от новой бутылки.')
 rows.forEach((r,i)=>{
  if(r.skipped)return
  const w=lab.done[i]
  page('0'+(i+1)+'   /   '+r.title)
  text(r.skill,true)
  for(const row of r.rows){
   text(row.label+' · '+row.actual)
   if(!row.ok)text('Для сверки · '+row.expected)
  }
  if(!i&&!w.requests?.length)text('Вопрос оператору · '+w.values.question)
  if(i===4){
   text(lab.done[3].skipped?'Протокол по примеру наставника':'Протокол по моему правилу',true)
   const output=runRule(ruleFor(lab),trial),control=runRule(reference(3),trial)
   trial.forEach(([id,,,ml],n)=>text(id+' · '+ml+' мл    /    правило — '+output[n]+'    /    контроль — '+control[n]))
  }
  if(i===5){
   text('Объём по событиям, мл',true)
   const pts=trial.slice(0,w.values.f0===reference(5).f0?3:4)
   const pos=(ml:number)=>position()+85-(ml-495)*7
   pdf.setFillColor('#ece6ff').rect(40,pos(505),510,70,'F')
   pts.forEach(([id,,,ml],j)=>{
    const x=90+j*130
    if(j)pdf.setDrawColor(purple).setLineWidth(2).line(x-130,pos(pts[j-1][3]),x,pos(ml))
    pdf.setFillColor(purple).circle(x,pos(ml),4,'F')
    pdf.setFont('body').setFontSize(11).text(id+' · '+ml,x,pos(ml)-10,{align:'center'})
   })
   advance(108)
   text('Сиреневая область — норма 495–505 мл.')
   text('Записка мастеру · без автоматической оценки',true)
   text(w.values.note)
  }
  text('Разбор',true)
  text(r.evidence)
  if(r.miss)text(r.practice)
 })
 pdf.save('portfolio-asu-'+a.id.slice(0,6)+'.pdf')
}
export async function certificate(a:import('./sync').Award){
 const {pdf,clean,purple}=await documentFor(a.role)
 pdf.setFillColor('#f2edff').rect(0,0,596,842,'F')
 pdf.setFillColor(purple).roundedRect(26,26,543,790,26,26,'F')
 const center=(s:string,y:number,size:number,color='#ffffff')=>{
 pdf.setTextColor(color).setFont('title').setFontSize(size)
 pdf.text(pdf.splitTextToSize(clean(s),460),298,y,{align:'center'})
 }
 center('НЕДЕЛЯ В ПРОФЕССИИ',95,14,'#d0f652')
 center('Сертификат',202,45)
 center('о прохождении виртуальной стажировки',240,15)
 center(a.person,350,28,'#d0f652')
 center(a.role,460,22)
 center('Выполнено 6 учебных заданий',570,16)
 center(new Date(a.issued).toLocaleDateString('ru-RU'),674,16)
 center('№ '+a.serial,730,12)
 center('Не подтверждает профессиональную квалификацию',772,10)
 pdf.save('certificate-'+a.serial.slice(0,8)+'.pdf')
}

export async function genericPortfolio(course:import('./course').Published,p:import('./CoursePlayer').Progress){
 const {unpack}=await import('./Worksheet')
 const {pdf,page,text}=await documentFor(course.name.slice(0,48),true)
 page('Мои работы')
 text(p.name,true)
 text(course.name+' · версия '+course.version,true)
 text(course.brief)
 text('Самостоятельные работы · '+p.reviews.filter(r=>r.ok).length+' из '+course.steps.length)
 course.steps.forEach((s,j)=>{
  const a=p.answers[j],r=p.reviews[j]
  if(!a||!r?.ok||r.closed)return
  page('Этап '+(j+1))
  text(s.title,true)
  text(s.material)
  text(s.task)
  text(s.artifact,true)
  if(s.tool==='sheet')s.cells?.forEach((cell,k)=>text(cell.label+' — '+unpack(a.value)[k]))
  else text(a.value+(s.tool==='number'?' '+s.unit:s.responseUnit&&/^[\d.,]+$/.test(a.value)?' '+s.responseUnit:''))
  if(a.note)text((windowFor(s)?'В пределах интервала — ':'')+a.note)
  text('Разбор',true)
  text(r.why)
 })
 pdf.save('portfolio-v'+course.version+'.pdf')
}
