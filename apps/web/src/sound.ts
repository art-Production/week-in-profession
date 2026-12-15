import {appStorage} from './storage'
import {useEffect,useRef,useState} from 'react'

export const defaults={music:false,plant:false,pings:true,motion:true,speed:30}
export type Settings=typeof defaults
const key='week.novel.prefs'
function read():Settings{
 try{return {...defaults,...JSON.parse(appStorage.getItem(key)||'{}')}}catch{return defaults}
}
function tone(ctx:AudioContext,hz:number,volume:number,duration:number,delay=0,output:AudioNode=ctx.destination){
 const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime+delay
 osc.frequency.value=hz
 gain.gain.setValueAtTime(0,t)
 gain.gain.linearRampToValueAtTime(volume,t+Math.min(.07,duration/5))
 gain.gain.exponentialRampToValueAtTime(.0001,t+duration)
 osc.connect(gain).connect(output)
 osc.start(t);osc.stop(t+duration+.01)
 return osc
}
export function useSound(quiet:boolean,enabled:boolean){
 const ctx=useRef<AudioContext|null>(null)
 const background=useRef<GainNode|null>(null)
 const [prefs,setPrefs]=useState(read)
 const [error,warn]=useState('')
 const [ready,start]=useState(false)
 const [system,reduce]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)
 function unlock(){
  if(!enabled)return
  try{
   const audio=ctx.current??=new AudioContext()
   if(!background.current){
    const bus=audio.createGain()
    bus.gain.value=quiet ? .32 : .75
    bus.connect(audio.destination)
    background.current=bus
   }
   if(audio.state==='suspended')void audio.resume().catch(()=>warn('Звук недоступен.'))
   start(true)
  }catch{warn('Браузер не поддерживает звук.')}
 }
 useEffect(()=>{
  const media=matchMedia('(prefers-reduced-motion: reduce)')
  const onChange=()=>reduce(media.matches)
  function visibility(){if(document.hidden)void ctx.current?.suspend();else void ctx.current?.resume()}
  media.addEventListener('change',onChange)
  document.addEventListener('visibilitychange',visibility)
  return ()=>{media.removeEventListener('change',onChange);document.removeEventListener('visibilitychange',visibility);void ctx.current?.close()}
 },[])
 useEffect(()=>{
  if(!enabled||ready)return
  window.addEventListener('pointerdown',unlock,{once:true})
  window.addEventListener('keydown',unlock,{once:true})
  return ()=>{window.removeEventListener('pointerdown',unlock);window.removeEventListener('keydown',unlock)}
 },[enabled,ready])
 function change(patch:Partial<Settings>){
  unlock()
  const next={...prefs,...patch}
  setPrefs(next)
  try{appStorage.setItem(key,JSON.stringify(next))}catch{warn('Настройки действуют только в этой вкладке.')}
 }
 function ping(){
  const c=ctx.current
  if(c&&prefs.pings){tone(c,660,.042,.18);tone(c,880,.03,.32,.11)}
 }
 useEffect(()=>{
  const c=ctx.current
  const bus=background.current
  if(c&&bus)bus.gain.setTargetAtTime(quiet ? .32 : .75,c.currentTime,.08)
 },[quiet,ready])
 useEffect(()=>{
  const c=ctx.current
  const bus=background.current
  if(!bus||!c||!enabled||!ready||(!prefs.music&&!prefs.plant))return
  const notes=[62,69,73,76,71,69,64,69,59,66,71,74,73,69,66,64]
  let i=0
  const live=new Set<AudioScheduledSourceNode>()
  function add(node:AudioScheduledSourceNode){live.add(node);node.onended=()=>live.delete(node)}
  if(prefs.plant){
   const buffer=c.createBuffer(1,c.sampleRate*3,c.sampleRate)
   const samples=buffer.getChannelData(0)
   for(let j=0;j<samples.length;j++)samples[j]=(Math.random()-.5)*.045
   const fan=c.createBufferSource(),filter=c.createBiquadFilter()
   fan.buffer=buffer;fan.loop=true;filter.frequency.value=540
   fan.connect(filter).connect(bus);fan.start();add(fan)
  }
  function beat(){
   if(document.hidden||!c||!bus)return
   if(prefs.music){
    const freq=440*2**((notes[i]-69)/12)
    add(tone(c,freq,.032,1.52,0,bus))
    if(i%4===0)add(tone(c,freq/2,.045,2.7,0,bus))
   }
   if(prefs.plant){
    add(tone(c,95,.04,.28,0,bus))
    add(tone(c,i%2?1240:1060,.009,.075,.29,bus))
   }
   i=(i+1)%notes.length
  }
  beat()
  const loop=setInterval(beat,650)
  return ()=>{clearInterval(loop);live.forEach(n=>n.stop())}
 },[ready,prefs.music,prefs.plant,enabled])
 return {prefs,change,system,error,ping,unlock,animate:prefs.motion&&!system}
}
export type AudioControls=ReturnType<typeof useSound>
