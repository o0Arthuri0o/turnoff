export type State = 'loading'|'ready'|'immersed'|'grabbing'|'shutdown'|'offline'|'error'
const paths: Record<State,State[]> = {
  loading:['ready','error'], ready:['immersed'], immersed:['grabbing','shutdown'],
  grabbing:['immersed','shutdown'], shutdown:['offline'], offline:[], error:[]
}
export class StateMachine {
  state: State = 'loading'
  go(next:State) {
    if (!paths[this.state].includes(next)) return false
    this.state=next
    return true
  }
}
export const tuning = {
  direction:-1, limit:Math.PI, snap:Math.PI*.955, damping:19,
  duration:1.5, intensity:1, curvature:.052, scanlines:.17, vibration:1, volume:.65
}
export class LeverController {
  angle=0
  target=0
  grabbed=false
  latched=false
  private previous=0
  grab(pointerAngle:number) {
    if (this.latched || this.grabbed) return false
    this.previous=pointerAngle
    this.target=this.angle
    this.grabbed=true
    return true
  }
  move(pointerAngle:number) {
    if (!this.grabbed || this.latched) return
    const delta=pointerAngle-this.previous
    this.previous=pointerAngle
    this.advance(Math.atan2(Math.sin(delta),Math.cos(delta))*tuning.direction)
  }
  advance(delta:number) {
    if (this.latched) return
    const resistance=this.target>tuning.limit*.76 && delta>0 ? .86 : 1
    this.target=Math.max(0,Math.min(tuning.limit,this.target+delta*resistance))
    if (this.target>=tuning.snap) {
      this.latched=true
      this.grabbed=false
      this.angle=this.target=tuning.limit
    }
  }
  release() {
    this.grabbed=false
    if (!this.latched) this.target=0
  }
  step(dt:number) {
    this.angle+=(this.target-this.angle)*(1-Math.exp(-dt*tuning.damping))
    if (Math.abs(this.target-this.angle)<.001) this.angle=this.target
    return this.angle
  }
}
