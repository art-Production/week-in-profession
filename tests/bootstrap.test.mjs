import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {gateway} from '../apps/ai/gateway.mjs'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

test('Первый запуск публикует экономиста один раз и сохраняет снятие с публикации',()=>{
 const file=join(mkdtempSync(join(tmpdir(),'week-test-')),'db.sqlite')
 const start=()=>gateway({initializeCatalog:true,file,enabled:false}).close()
 start()
 start()
 const db=new DatabaseSync(file)
 try{
  const [row]=db.prepare('SELECT data FROM releases').all()
  assert.equal(JSON.parse(row.data).steps.length,6)
  assert.equal(db.prepare('SELECT count(*) n FROM courses').get().n,1)
  const doc=JSON.parse(db.prepare('SELECT doc FROM courses').get().doc)
  assert.equal(doc.live,3)
  doc.live=0
  db.prepare('UPDATE courses SET doc=?').run(JSON.stringify(doc))
  start()
  assert.equal(JSON.parse(db.prepare('SELECT doc FROM courses').get().doc).live,0)
 }finally{db.close()}
})
