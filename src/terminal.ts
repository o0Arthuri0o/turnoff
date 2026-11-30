const lines = ['Go outside.', 'Touch grass.', 'Build a snowman.', 'Winter arc is coming.']
export const message = lines.join('\n')
const columns = Math.max(...lines.map(line => line.length)) + 1
export class Terminal {
  readonly canvas=document.createElement('canvas')
  private ctx=this.canvas.getContext('2d')!
  private count=0
  private next=0
  private lastCursor=false
  private complete=false
  constructor(private onKey:()=>void, private onComplete:()=>void) {}
  resize(w:number,h:number) {
    const ratio=Math.min(1, 720/w, 360/h)
    this.canvas.width=Math.round(w*ratio)
    this.canvas.height=Math.round(h*ratio)
    this.paint(true)
  }
  update(ms:number) {
    let dirty=false
    if (this.count<message.length && ms>=this.next) {
      const char=message[this.count++]
      if(char!=='\n')this.onKey()
      this.next=ms+(char==='\n'?260:char==='.'?350:30+Math.random()*48)
      dirty=true
    }
    const cursor=Math.floor(ms/540)%2===0
    if(dirty||this.lastCursor!==cursor){this.paint(cursor);this.lastCursor=cursor;dirty=true}
    if(this.count===message.length&&!this.complete){
      this.complete=true
      this.onComplete()
      document.querySelector('#message')!.textContent=message
    }
    return dirty
  }
  private paint(cursor:boolean){
    const {ctx,canvas}=this,w=canvas.width,h=canvas.height
    ctx.fillStyle='#07100b';ctx.fillRect(0,0,w,h)
    const px=Math.min(w*.69/(columns*.6),h*.084,44*(w/innerWidth))
    ctx.font=`${px}px "Courier New",monospace`
    const leading=px*1.36,cell=ctx.measureText('M').width
    const x=Math.round((w-columns*cell)/2),y=(h-3*leading)/2
    ctx.textBaseline='middle';ctx.fillStyle='#b7eca2';ctx.shadowBlur=px*.10;ctx.shadowColor='#9ccb96'
    const lines=message.slice(0,this.count).split('\n')
    lines.forEach((line,i)=>ctx.fillText(line,x,y+i*leading))
    if(cursor)ctx.fillRect(x+lines.at(-1)!.length*cell,y+(lines.length-1)*leading-px*.5,cell*.88,px)
    ctx.shadowBlur=0
  }
}
