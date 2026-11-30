import { BoxGeometry, Color, HemisphereLight, PMREMGenerator, ShadowMaterial, CanvasTexture, DirectionalLight, Mesh, MeshBasicMaterial, PerspectiveCamera, Plane, PlaneGeometry, Raycaster, Scene, SRGBColorSpace, Texture, Vector2, Vector3, WebGPURenderer } from 'three/webgpu'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { photographicWall, wallHeight } from './panel'
import { glassSurface } from './glass'
import { TubePipeline, type Collapse } from './effects'
import type { Terminal } from './terminal'

export interface View {
  grabZone(): {x:number, y:number, radius:number}
  resize(): void
  sample(x: number, y: number): {angle: number, hit: boolean}
  draw(angle: number, sway: number): void
  capture(): void
  collapse(scale: Collapse['scale']): void
  release(): void
  offline(time: number, dirty: boolean): void
}

// Dimensions are in the native GLB coordinate system. Photo coordinates
// locate the centre of the spindle in the matching frontal photograph.
const width = 0.204
const height = width * 0.75
const pivotX = 0.665
const pivotY = 0.476
// Keep the sign and full hand travel in frame on narrow screens.
function framing() {
  const portrait = matchMedia('(max-width: 640px) and (orientation: portrait) and (pointer: coarse) and (hover: none)').matches
  return {
    fraction: portrait ? .84 : .96,
    centerX: portrait ? .46 : .5,
    centerY: portrait ? .54 : .5,
  }
}
export async function createScene(canvas: HTMLCanvasElement, terminal: Terminal): Promise<View> {
  const renderer = new WebGPURenderer({canvas, antialias: true})
  await renderer.init()
  const scene = new Scene()
  const camera = new PerspectiveCamera(32, 1, .001, 4)
  const {scene: model} = await new GLTFLoader().loadAsync('/models/metro-panel.glb')
  const lever = model.getObjectByName('Red_Lever')!
  // The reference plate supplies the sign and wall, including their reflections.
  const wall = model.getObjectByName('model_part1')!
  wall.visible = false
  scene.add(model)
  const center = lever.position.clone()
  const photo = new Image()
  photo.src = '/textures/panel-wall.webp'
  await photo.decode()
  const plate = new CanvasTexture(photographicWall(photo))
  plate.colorSpace = SRGBColorSpace
  const backdrop = new Mesh(new PlaneGeometry(width,height*wallHeight),new MeshBasicMaterial({map:plate}))
  backdrop.position.set(center.x + (.5-pivotX)*width, center.y + (pivotY-.5)*height,.018)
  // Long fluorescent reflections match the highlights baked into the wall.
  const carriage = new Scene()
  carriage.background = new Color('#514a40')
  const tube = new Mesh(new BoxGeometry(5,.09,.12),
    new MeshBasicMaterial({color:new Color(5.8,5.55,5.05)}))
  tube.position.set(-.6,1.45,1.15)
  const secondTube = tube.clone()
  secondTube.position.y += .22
  carriage.add(tube,secondTube)
  const pmrem = new PMREMGenerator(renderer)
  const reflectionMap = pmrem.fromScene(carriage,.018,.05,12,{size:128})
  scene.environment = reflectionMap.texture
  tube.geometry.dispose()
  tube.material.dispose()
  pmrem.dispose()

  scene.add(backdrop,new HemisphereLight(0xf6eddf,0x716257,.8))
  const light = new DirectionalLight(0xfff1db,1.65)
  light.target.position.copy(center)
  light.position.copy(center).add(new Vector3(-.055,.10,.085))
  renderer.shadowMap.enabled = true
  light.castShadow = true
  light.shadow.mapSize.set(512,512)
  Object.assign(light.shadow.camera,{left:-.048,right:.048,top:.048,bottom:-.048,near:.045,far:.24})
  light.shadow.camera.updateProjectionMatrix()
  light.shadow.normalBias = .00010
  light.shadow.bias = -.00012
  light.shadow.autoUpdate = false
  light.shadow.needsUpdate = true
  model.traverseVisible(node=>{
    if(node instanceof Mesh) node.castShadow = node.receiveShadow = true
  })
  const contact = new Mesh(new PlaneGeometry(.10,.10),
    new ShadowMaterial({opacity:.33,depthWrite:false}))
  contact.position.set(center.x,center.y,backdrop.position.z+.00002)
  contact.receiveShadow = true
  scene.add(light,light.target,contact)
  const pipeline = new TubePipeline(renderer,terminal)
  const ray = new Raycaster(), ndc = new Vector2(), point = new Vector3()
  const hitRadius = .022
  const plane = new Plane(new Vector3(0,0,1),-center.z)
  let restX = backdrop.position.x
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
    renderer.setSize(innerWidth,innerHeight,false)
    camera.aspect = innerWidth/innerHeight
    const frame = framing()
    const visibleHeight = width*frame.fraction/camera.aspect
    camera.position.copy(backdrop.position)
    restX = backdrop.position.x + (frame.centerX-.5)*width
    camera.position.x = restX
    camera.position.y += (.5-frame.centerY)*height
    camera.position.z += visibleHeight/(2*Math.tan(camera.fov*Math.PI/360))
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
  resize()
  renderer.render(scene,camera)
  await pipeline.loadScreen()
  resize()
  return {
    resize,
    grabZone() {
      point.copy(center).project(camera)
      const x=(1+point.x)*innerWidth/2, y=(1-point.y)*innerHeight/2
      point.copy(center)
      point.x+=hitRadius
      point.project(camera)
      return {x,y,radius:Math.hypot((1+point.x)*innerWidth/2-x,(1-point.y)*innerHeight/2-y)}
    },
    sample(x,y) {
      ray.setFromCamera(ndc.set(x*2-1,1-y*2),camera)
      ray.ray.intersectPlane(plane,point)
      const dx = point.x-center.x, dy = point.y-center.y
      return {angle:Math.atan2(dy,dx),hit:Math.hypot(dx,dy)<hitRadius}
    },
    draw(angle,sway) {
      if(lever.rotation.z !== -angle) light.shadow.needsUpdate = true
      lever.rotation.z = -angle
      camera.position.x = restX+sway*.00035
      camera.rotation.z = sway*.0012
      renderer.render(scene,camera)
    },
    capture:()=>pipeline.capture(scene,camera),
    collapse:s=>pipeline.collapse(s),
    offline:(t,dirty)=>pipeline.offline(t,dirty),
    release() {
      pipeline.releaseShot()
      scene.traverse(node=>{
        if (!(node instanceof Mesh)) return
        node.geometry.dispose()
        for (const material of [node.material].flat()) {
          for (const value of Object.values(material)) if (value instanceof Texture) value.dispose()
          material.dispose()
        }
      })
      scene.environment = null
      reflectionMap.dispose()
      light.shadow.dispose()
      scene.clear()
    }
  }
}

export async function createPhotoView(canvas: HTMLCanvasElement, terminal: Terminal): Promise<View> {
  const ctx = canvas.getContext('2d')!
  const [plate, handle] = await Promise.all(['panel-idle','lever-cutout'].map(async name=>{
    const image = new Image()
    image.src = '/textures/'+name+'.webp'
    await image.decode()
    return image
  }))
  const background = photographicWall(plate)
  const patina = glassSurface()
  canvas.hidden = false
  let w=0,h=0,x=0,y=0
  function resize() {
    canvas.width = innerWidth
    canvas.height = innerHeight
    const frame = framing()
    w = innerWidth/frame.fraction
    h = w*.75
    x = innerWidth/2+(pivotX-frame.centerX)*w
    y = innerHeight/2+(pivotY-frame.centerY)*h
  }
  resize()
  return {
    resize,
    grabZone:()=>({x,y,radius:w*.11}),
    sample(px,py) {
      const dx=px*innerWidth-x, dy=y-py*innerHeight
      return {angle:Math.atan2(dy,dx),hit:Math.hypot(dx,dy)<w*.11}
    },
    draw(angle) {
      const left=x-pivotX*w, top=y-pivotY*h
      ctx.fillStyle = '#827369'
      ctx.fillRect(0,0,canvas.width,canvas.height)
      ctx.drawImage(background,left,top-h*(wallHeight-1)/2,w,h*wallHeight)
      ctx.save()
      ctx.translate(x,y)
      ctx.rotate(angle)
      const scale=w/plate.width
      ctx.drawImage(handle,-handle.width*scale/2,-handle.height*scale/2,handle.width*scale,handle.height*scale)
      ctx.restore()
    },
    capture(){canvas.parentElement!.style.background='#07100b'; canvas.style.background='#07100b'},
    collapse(s){canvas.style.transform='scale('+s.x+','+s.y+')';canvas.style.filter='brightness('+s.brightness+')'},
    release(){canvas.style.transform='';canvas.style.filter=''},
    offline(_time,dirty){
      if (!dirty) return
      ctx.drawImage(terminal.canvas,0,0,canvas.width,canvas.height)
      ctx.globalAlpha = .16
      const side = Math.max(canvas.width,canvas.height)
      ctx.drawImage(patina,(canvas.width-side)/2,(canvas.height-side)/2,side,side)
      ctx.globalAlpha = 1
    }
  }
}
