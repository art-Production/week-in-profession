import {appStorage} from './storage.ts'
import {roles} from './content.ts'

export const profiles=[
 {slug:'control',mode:'6 заданий и итог',activity:'Измерения',aliases:'асутп автоматизация инженер датчик измерения техника',device:'Телефон или компьютер',time:'15–20 минут на этап',tool:'Схема, журнал и протокол',outcome:'Соберёшь правило отбора, испытаешь его на второй смене и подготовишь записку с графиком.',story:'Мастер смены получил сигнал о недоливе. Если сигнал ложный, остановка линии задержит всю партию. Разберись, каким данным можно доверять.'},
 {slug:'economy',mode:'Учебный пример',activity:'Расчёты',aliases:'экономика расчеты деньги бюджет затраты доставка цена упаковка коробки смета поставщики',device:'Телефон или компьютер',time:'3 минуты',tool:'Сравнение тарифов',outcome:'Сравнишь стоимость перевозки и объяснишь, что ещё важно при выборе.',story:'Завод получил два предложения на доставку. Одна компания берёт плату за машину, другая считает только коробки. Выбери подходящий тариф для заказа.'},
 {slug:'analysis',mode:'Демо интервью',activity:'Интервью',aliases:'аналитика ит it системный аналитик интервью требования диалог',device:'Телефон или компьютер',time:'5 минут',tool:'Интервью с мастером',outcome:'Сформулируешь правило, которое поможет разработчику убрать дубли из журнала.',story:'Одно и то же сообщение появляется на экране мастера дважды. Выясни, когда два сигнала описывают один случай, а когда их нужно проверить отдельно.'}
].map((p,id)=>({...roles[id],...p,id}))

export const steps=['Карточка случая','Схема измерений','Журнал партии № 24','Правило отбора','Другая смена','Записка мастеру']
export const normalize=(text:string)=>text.toLowerCase().replaceAll('ё','е').replace(/[^а-яa-z0-9]/g,'')
export function findRoles(search:string,areas:string[],activity:string,device:string){
 const key=normalize(search)
 return profiles.filter(p=>
  (!areas.length||areas.includes(p.tag))&&(!activity||p.activity===activity)&&
  (device!=='phone'||p.device.includes('Телефон'))&&
  [p.name,p.tag,p.aliases,p.activity].some(value=>normalize(value).includes(key)))
}
export const levelFor=(grade:number)=>grade>=10?'Повышенная':'Базовая'
export type Attempt={
 final?:import("./results").Reflection;draft?:import("./results").Reflection; lab?:import("./engine").Lab;story?:import('./story').Progress;
 id:string;name:string;avatar:number;grade:number;level:string;version:1;
 stage:'pass'|'scene'|'case';line:number;source:string;phase:string;question:string;reviewed:boolean
}
export function readAttempts():Attempt[]{
 try{
  const data=JSON.parse(appStorage.getItem('week.control.v1')||'[]')
  return Array.isArray(data)?data.filter(t=>t?.version===1&&typeof t.id==='string'&&['pass','scene','case'].includes(t.stage)&&Number.isInteger(t.line)&&t.line>=0&&t.line<3&&Number.isInteger(t.avatar)&&t.avatar>=0&&t.avatar<4):[]
 }catch{return []}
}
