import {createHash} from 'node:crypto'
import course from './economist-course.json' with {type:'json'}
import {issues,assess} from '../web/src/course.ts'

// Snapshot of the approved release only. Never import accounts or author drafts.
export function bootstrap(db){
 const id='80138d6d-2235-4765-9045-6128ed5cab84'
 const rev=3
 db.exec('BEGIN IMMEDIATE')
 try{
  if(!db.prepare('SELECT 1 FROM courses LIMIT 1').get()){
   const data=JSON.stringify(course)
   const answers=course.steps.map(step=>({value:JSON.stringify(step.cells.map(c=>String(c.key))),note:''}))
   if(createHash('sha256').update(data).digest('hex')!=='8d0465e4d1af7be9446830b2df66344df4ba78e4e4c31945f90e92b52c9f7827'
     ||issues(course).length||!course.steps.every((s,i)=>assess(s,answers[i]).ok))
    throw Error('Проверьте версию стартовой стажировки экономиста')
   const doc={id,rev,live:rev,approved:rev,versions:[rev],data:course,
    proof:{rev,at:1797311413182,answers},
    log:[{at:1797311487130,op:'publish',role:'publisher',rev,detail:'Исходная публикация'},
         {at:1797311487113,op:'approve',role:'reviewer',rev,detail:''},
         {at:1797311413182,op:'proof',role:'author',rev,detail:''}]}
   db.prepare('INSERT INTO revisions VALUES(?,?,?)').run(id,rev,data)
   db.prepare('INSERT INTO releases VALUES(?,?,?)').run(id,rev,data)
   db.prepare('INSERT INTO courses VALUES(?,?)').run(id,JSON.stringify(doc))
  }
  db.exec('COMMIT')
 }catch(error){db.exec('ROLLBACK');throw error}
}
