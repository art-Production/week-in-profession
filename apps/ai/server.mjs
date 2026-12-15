import {createServer} from 'node:http'
import {configured} from './gateway.mjs'
const api=configured()
const server=createServer((req,res)=>{
 if(!req.url.startsWith('/api/ai/')){res.writeHead(404);res.end();return}
 req.url=req.url.slice(7)
 api.handle(req,res)
})
server.requestTimeout=20000
server.headersTimeout=10000
server.listen(Number(process.env.AI_PORT||8173),'127.0.0.1')
function stop(){server.close(()=>api.close())}
process.once('SIGINT',stop)
process.once('SIGTERM',stop)