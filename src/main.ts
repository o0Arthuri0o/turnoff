import './styles.css'
import { MetroAudio } from './audio'
import { HandTracker } from './hand'
import { LeverController, StateMachine, tuning } from './mechanics'
import { Collapse } from './effects'
import { createPhotoView, createScene, type View } from './scene'
import { Terminal } from './terminal'

const element = <T extends HTMLElement>(id:string) => document.getElementById(id) as T
const stage=element('stage'), entry=element('entry'), hint=element('hint'), pointer=element('pointer')
const grabZone=element('grab-zone')
const zoneLabel=grabZone.querySelector('span')!
const zoneLabels={
  aim:'Move hand into ring',
  over:'Pinch thumb + index',
  grabbed:'Grip locked · turn ↻',
}
function updateGrabZone(){
  grabZone.hidden=!hand.cameraActive || (owner!==undefined && owner!=='hand')
  if(grabZone.hidden)return
  hint.hidden=true
  const {x,y,radius}=view.grabZone()
  grabZone.style.left=x+'px'
  grabZone.style.top=y+'px'
  grabZone.style.width=radius*2+'px'
  const state=owner==='hand'?'grabbed':!pointer.hidden && pointer.dataset.state==='over'?'over':'aim'
  if(grabZone.dataset.state!==state){
    grabZone.dataset.state=state
    zoneLabel.textContent=zoneLabels[state]
  }
}
const enter=element<HTMLButtonElement>('enter'), status=element('status')
const flow=new StateMachine(), lever=new LeverController(), audio=new MetroAudio(), hand=new HandTracker()
const terminal=new Terminal()
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const collapse=new Collapse(reduced)
let view:View, owner:number|'hand'|'key'|undefined
let nextTubeFrame=0
let previous=0, elapsed=0, frame=0, resized=true
const debug=new URLSearchParams(location.search).get('debug')==='true' ? document.createElement('aside') : undefined
const metrics=document.createElement('output')
if(debug){
  debug.id='debug'
  debug.append(metrics)
  document.body.append(debug)
}
function release(input:typeof owner){
  if(input!==owner || owner===undefined)return
  owner=undefined
  lever.release()
  flow.go('immersed')
}
function grab(input:NonNullable<typeof owner>,angle:number){
  if(flow.state!=='immersed'||!lever.grab(angle))return false
  if(input!=='hand')pointer.hidden=true
  owner=input
  hint.hidden=true
  flow.go('grabbing')
  return true
}
function render(now:number){
  const dt=previous?Math.min((now-previous)/1000,.08):0
  previous=now
  if(flow.state==='offline'){
    const dirty=terminal.update(now)
    if(dirty || resized || (!reduced && now>=nextTubeFrame)){
      view.offline(reduced?0:now/1000,dirty||resized)
      nextTubeFrame=now+1000/12
    }
    resized=false
  }else if(flow.state==='shutdown'){
    elapsed+=dt
    collapse.at(elapsed/tuning.duration)
    view.collapse(collapse.scale)
    if(elapsed>=tuning.duration){
      flow.go('offline')
      view.release()
      collapse.dispose()
      resized=true
    }
  }else{
    if(owner==='key')lever.advance(dt*1.9)
    const last=lever.angle, angle=lever.step(dt)
    if(dt && angle!==last)audio.move((angle-last)/dt)
    const sway=reduced?0:Math.sin(now*.0017)+.16*Math.sin(now*.031)
    view.draw(lever.latched?tuning.limit:angle,sway*tuning.vibration)
    updateGrabZone()
    if(lever.latched && flow.go('shutdown')){
      owner=undefined
      pointer.hidden=true
      grabZone.hidden=true
      hand.stop()
      audio.shutdown()
      view.capture()
    }
  }
  if(debug)metrics.value=flow.state+' · '+Math.round(lever.angle*180/Math.PI)+'° · '+hand.state
  frame=requestAnimationFrame(render)
}
stage.onpointerdown=e=>{
  const p=view?.sample(e.clientX/innerWidth,e.clientY/innerHeight)
  if(e.button===0&&p?.hit&&grab(e.pointerId,p.angle))stage.setPointerCapture(e.pointerId)
}
stage.onpointermove=e=>{
  if(owner===e.pointerId)lever.move(view.sample(e.clientX/innerWidth,e.clientY/innerHeight).angle)
}
stage.onlostpointercapture=stage.onpointercancel=stage.onpointerup=e=>release(e.pointerId)
stage.onkeydown=e=>{
  if(e.key==='ArrowRight'){e.preventDefault();grab('key',0)}
}
window.addEventListener('keyup',e=>{if(e.key==='ArrowRight')release('key')})
window.addEventListener('blur',()=>release(owner))
enter.onclick=()=>{
  if(!flow.go('immersed'))return
  entry.hidden=true
  hint.hidden=false
  stage.focus()
  audio.setVolume(tuning.volume)
  void audio.start().catch(()=>{status.textContent='Audio unavailable.'})
  void hand.start((x,y,pinch)=>{
    if(flow.state!=='immersed' && flow.state!=='grabbing')return
    if(owner!==undefined&&owner!=='hand')return
    pointer.hidden=false
    pointer.style.transform='translate('+x*innerWidth+'px,'+y*innerHeight+'px) translate(-50%,-50%)'
    const p=view.sample(x,y)
    if(!pinch)release('hand')
    else if(owner==='hand')lever.move(p.angle)
    else if(p.hit)grab('hand',p.angle)
    pointer.dataset.state=owner==='hand'?'grabbed':p.hit?'over':'tracking'
  },()=>{pointer.hidden=true;release('hand')},debug).catch(()=>{
    status.textContent='Camera unavailable. Drag the switch clockwise or hold the right arrow.'
    if(!hint.hidden)hint.textContent=matchMedia('(pointer: coarse)').matches
      ? 'Drag the lever clockwise through a half turn.' : 'Drag the lever clockwise through a half turn or hold →'
  })
}
function resize(){
  terminal.resize(innerWidth,innerHeight)
  view?.resize()
  resized=true
}
document.addEventListener('visibilitychange',()=>{
  cancelAnimationFrame(frame)
  audio.pause(document.hidden)
  previous=0
  if(document.hidden)release(owner)
  else if(view)frame=requestAnimationFrame(render)
})
window.addEventListener('resize',resize)
async function start(){
  resize()
  try{
    view=await createScene(element<HTMLCanvasElement>('world'),terminal)
    view.draw(0,0)
  }catch(error){
    console.warn('Using photographic scene',error)
    element('world').hidden=true
    view=await createPhotoView(element<HTMLCanvasElement>('glass'),terminal)
  }
  flow.go('ready')
  enter.disabled=false
  if(!document.hidden)frame=requestAnimationFrame(render)
}
void start().catch(error=>{
  console.error(error)
  flow.go('error')
  entry.querySelector('small')!.textContent='The scene could not load. Reload to try again.'
})
