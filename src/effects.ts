import {CanvasTexture,Color,NearestFilter,FrontSide,MeshBasicNodeMaterial,PlaneGeometry,RenderPipeline,RenderTarget,SRGBColorSpace,WebGPURenderer,Scene,type Camera,Mesh,MeshStandardMaterial,MeshStandardNodeMaterial,OrthographicCamera,AmbientLight,DirectionalLight,Box3,Vector3} from 'three/webgpu'
import {abs,dot,exp,float,fract,length,max,normalView,screenUV,sin,smoothstep,texture,uniform,uv,vec2,vec3,vec4} from 'three/tsl'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {glassSurface} from './glass'
import {tuning} from './mechanics'
import {gsap} from './vendor/gsap'
import type {Terminal} from './terminal'

export class Collapse {
  scale={x:1,y:1,brightness:1,glow:0,glass:0}
  private timeline=gsap.timeline({paused:true})
  constructor(reduced:boolean){
    const s=this.scale,peak=reduced?1:1+.22*tuning.intensity
    this.timeline.to(s,{brightness:peak,duration:.10},.08)
      .to(s,{y:.003,duration:.20,ease:'power3.in'},.10)
      .to(s,{glow:1,duration:.12},.21)
      .to(s,{x:.004,duration:.20,ease:'power2.in'},.30)
      .to(s,{glow:0,brightness:0,duration:.30,ease:'power2.out'},.50)
      .to(s,{glass:1,duration:.70},.80)
  }
  at(progress:number){this.timeline.progress(Math.max(0,Math.min(1,progress)))}
  dispose(){this.timeline.kill()}
}

export class TubePipeline {
  private shot=new RenderTarget(1,1)
  private terminalTexture:CanvasTexture
  private stage:RenderPipeline
  private display=new Scene()
  private camera=new OrthographicCamera(-1,1,1,-1,.01,10)
  private dimensions=new Vector3()
  private size=uniform(vec2(1,1))
  private brightness=uniform(1)
  private glow=uniform(0)
  private glass=uniform(0)
  private tubeImage=new RenderTarget(1,1)
  private lens:RenderPipeline
  private clock=uniform(0)
  private textPlane=new Mesh(new PlaneGeometry(2,2),new MeshBasicNodeMaterial())
  private scan=uniform(tuning.scanlines)
  private resolution=uniform(vec2(1,1))
  constructor(private renderer:WebGPURenderer,terminal:Terminal){
    this.terminalTexture=new CanvasTexture(terminal.canvas)
    this.terminalTexture.magFilter=NearestFilter
    this.terminalTexture.generateMipmaps=false
    this.terminalTexture.colorSpace=SRGBColorSpace
    const shotCenter=uv().sub(.5)
    const local=shotCenter.div(this.size)
    const edge=max(abs(local.x),abs(local.y))
    const mask=float(1).sub(smoothstep(.492,.504,edge))
    const sceneColor=texture(this.shot.texture,local.add(.5)).rgb.mul(this.brightness).mul(mask)
    const beam=exp(abs(shotCenter.y).mul(-370)).mul(exp(abs(shotCenter.x).div(this.size.x).pow(4).negate().mul(12))).mul(this.glow)
    const reflection=exp(length(shotCenter.sub(vec2(-.25,-.38)).mul(vec2(1,5))).mul(-5)).mul(.008)
    this.stage=new RenderPipeline(renderer,vec4(sceneColor.add(vec3(.8,.95,.82).mul(beam)).add(reflection.mul(this.glass)),1))
    // Inverse barrel mapping, with overscan so the lens always samples the glass.
    const p=uv().sub(.5).mul(2)
    const aspectScale=this.resolution.div(length(this.resolution))
    const radius=dot(p.mul(aspectScale),p.mul(aspectScale))
    const lensUV=p.mul(radius.mul(.38).add(1)).div(1.38).mul(.5).add(.5)
    const pixel=vec2(1,1).div(this.resolution)
    const split=p.mul(pixel).mul(radius).mul(1.4)
    const sample=texture(this.tubeImage.texture,lensUV)
    const rgb=vec3(texture(this.tubeImage.texture,lensUV.add(split)).r,sample.g,
      texture(this.tubeImage.texture,lensUV.sub(split)).b)
    const sweep=fract(lensUV.y.sub(this.clock.mul(.10))).sub(.5)
    const beamBand=exp(sweep.mul(sweep).mul(-140)).mul(.064).add(.936)
    const grain=fract(sin(dot(uv().mul(this.resolution).floor(),vec2(12.9898,78.233))
      .add(this.clock.mul(12).floor())).mul(43758.5453)).sub(.5).mul(.0022)
    const vignette=float(1).sub(radius.mul(.42))
    this.lens=new RenderPipeline(renderer,vec4(rgb.mul(beamBand).mul(vignette).add(grain),1))
    this.camera.position.z=3
    this.display.background=new Color(0x030403)
  }

  async loadScreen(){
    const {scene:model}=await new GLTFLoader().loadAsync('/models/crt-screen.glb')
    const screen=model.getObjectByName('output_unwrapped')
    if(!(screen instanceof Mesh) || !(screen.material instanceof MeshStandardMaterial)){
      throw new Error('CRT glass mesh is missing')
    }
    // A separate emissive phosphor plane sits behind the front of the tube.
    const textUV=uv()
    const ink=texture(this.terminalTexture,textUV).rgb
    const scan=float(1).sub(sin(textUV.y.mul(this.resolution.y).mul(2.1)).add(1).mul(this.scan))
    const grille=sin(textUV.x.mul(this.resolution.x).mul(2.09)).mul(.035).add(.965)
    // A short horizontal video trail follows bright character strokes.
    const trailOffset=vec2(2.5,0).div(this.resolution)
    const halo=texture(this.terminalTexture,textUV.sub(trailOffset)).rgb.mul(.18)
      .add(texture(this.terminalTexture,textUV.sub(trailOffset.mul(2.5))).rgb.mul(.055))
    this.textPlane.material.colorNode=ink.mul(scan).mul(grille).mul(1.24).add(halo)
    const original=screen.material
    const glass=new MeshStandardNodeMaterial()
    glass.map=original.map
    glass.normalMap=original.normalMap
    glass.roughnessMap=original.roughnessMap
    glass.metalnessMap=original.metalnessMap
    glass.roughness=.85
    glass.metalness=.32
    const face=screenUV.sub(.5)
    const dustUV=face.mul(this.resolution.div(max(this.resolution.x,this.resolution.y))).add(.5)
    const dust=texture(new CanvasTexture(glassSurface()),dustUV).a
    const lampY=face.y.add(.36).add(face.x.add(.08).pow2().mul(.22))
    const lamp=exp(abs(lampY).mul(-70)).mul(exp(face.x.add(.26).pow2().mul(-12)))
    glass.emissiveNode=vec3(.76,.85,.78).mul(lamp.mul(.072).add(dust.mul(.09)))
    glass.side=FrontSide
    glass.transparent=true
    glass.depthWrite=false
    // Light crosses the face more readily than the thick, oblique rim.
    glass.opacityNode=float(1).sub(abs(normalView.z)).pow(2).mul(.55).add(.31)
    screen.material=glass
    original.dispose()

    const bounds=new Box3().setFromObject(model)
    bounds.getSize(this.dimensions)
    model.position.sub(bounds.getCenter(new Vector3()))
    const light=new DirectionalLight(0xe4f0e7,1.35)
    light.position.set(-2,3,4)
    this.textPlane.position.z=-this.dimensions.z*.55
    this.display.add(this.textPlane,model,new AmbientLight(0xffffff,.9),light)
  }
  capture(scene:Scene,camera:Camera){
    this.shot.setSize(this.renderer.domElement.width,this.renderer.domElement.height)
    this.renderer.setRenderTarget(this.shot);this.renderer.render(scene,camera);this.renderer.setRenderTarget(null)
  }
  collapse(s:Collapse['scale']){
    this.size.value.set(s.x,s.y);this.brightness.value=s.brightness;this.glow.value=s.glow;this.glass.value=s.glass
    this.stage.render()
  }
  offline(t:number,dirty:boolean){
    const {width,height}=this.renderer.domElement
    this.clock.value=t
    if(dirty || width!==this.tubeImage.width || height!==this.tubeImage.height){
      this.terminalTexture.needsUpdate=true
      this.scan.value=tuning.scanlines
      this.resolution.value.set(width,height)
      this.tubeImage.setSize(width,height)
      const aspect=width/height
      const halfHeight=Math.min(this.dimensions.y,this.dimensions.x/aspect)*.46
      this.camera.left=-halfHeight*aspect
      this.camera.right=halfHeight*aspect
      this.camera.top=halfHeight
      this.camera.bottom=-halfHeight
      this.camera.updateProjectionMatrix()
      this.textPlane.scale.set(halfHeight*aspect,halfHeight,1)
      this.renderer.setRenderTarget(this.tubeImage)
      this.renderer.render(this.display,this.camera)
      this.renderer.setRenderTarget(null)
    }
    this.lens.render()
  }
  releaseShot(){this.stage.dispose();this.shot.dispose()}
}
