import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import {attach} from '../ai/gateway.mjs'
export default defineConfig({plugins:[react(),{name:'week-ai',configureServer:attach,configurePreviewServer:attach}],base:'./',server:{host:'127.0.0.1',port:5173,strictPort:true,fs:{deny:['**/.env','**/.env.*','**/*.{crt,pem}','**/.git/**','**/apps/ai/**']}}})