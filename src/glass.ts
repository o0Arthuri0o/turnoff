// A fixed surface map keeps dust and cleaning marks attached to the outer glass.
export function glassSurface() {
  const canvas = document.createElement('canvas')
  const size = canvas.width = canvas.height = 768
  const ctx = canvas.getContext('2d')!
  let seed = 80135
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (let i = 0; i < 45; i++) {
    const x = random()*size, y = random()*size, radius = 22+random()*100
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(random()*Math.PI)
    ctx.scale(1,.28)
    const smear = ctx.createRadialGradient(0,0,0,0,0,radius)
    smear.addColorStop(0,'rgba(255,255,255,.15)')
    smear.addColorStop(1,'rgba(255,255,255,0)')
    ctx.fillStyle = smear
    ctx.fillRect(-radius,-radius,radius*2,radius*2)
    ctx.restore()
  }
  for (let i = 0; i < 1800; i++) {
    const x=random()*size, y=random()*size
    ctx.fillStyle='rgba(255,255,255,'+(.12+random()*.47)+')'
    ctx.fillRect(x,y,.5+random()*1.5,.5+random())
  }
  ctx.strokeStyle='rgba(255,255,255,.19)'
  ctx.lineWidth=.65
  for (let i=0;i<36;i++) {
    const x=random()*size,y=random()*size
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.quadraticCurveTo(x+6,y+4,x+10+random()*24,y+random()*12)
    ctx.stroke()
  }
  // Partial oily finger marks catch the reflection as a group of fine ridges.
  for (const [x, y, angle] of [[.28,.24,-.45],[.74,.7,.32],[.83,.31,.8]]) {
    ctx.save()
    ctx.translate(x*size,y*size)
    ctx.rotate(angle)
    for(let ridge=4;ridge<24;ridge++){
      ctx.beginPath()
      ctx.ellipse(0,ridge*.6,ridge*1.65,ridge*2.1,0,-2.5+random()*.6,.3+random()*.65)
      ctx.lineWidth=.8
      ctx.strokeStyle='rgba(255,255,255,'+(.13+random()*.16)+')'
      ctx.stroke()
    }
    ctx.restore()
  }
  return canvas
}
