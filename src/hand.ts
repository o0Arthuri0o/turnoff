import type { HandLandmarker } from '@mediapipe/tasks-vision'
import visionUrl from '@mediapipe/tasks-vision?url'
import simdJs from '@mediapipe/tasks-vision/vision_wasm_internal.js?url'
import simdWasm from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url'
import scalarJs from '@mediapipe/tasks-vision/vision_wasm_nosimd_internal.js?url'
import scalarWasm from '@mediapipe/tasks-vision/vision_wasm_nosimd_internal.wasm?url'
import { GestureDetector, type Landmark } from './gesture'

type Sample = (x: number, y: number, pinched: boolean) => void
type Files = { wasmLoaderPath: string; wasmBinaryPath: string }
const asset = (path: string) => new URL(path, document.baseURI).href
const trackingRoot = `${import.meta.env.BASE_URL}mediapipe/`

export class HandTracker {
  readonly gesture = new GestureDetector()
  readonly settings = this.gesture.settings
  inferenceMs = 0
  state = 'idle'
  private serial = 0
  private stream?: MediaStream
  private video?: HTMLVideoElement
  private worker?: Worker
  private cancelInit?: () => void
  private detector?: HandLandmarker
  private timer = 0
  private debugView?: HTMLCanvasElement

  get cameraActive() { return this.stream?.active === true }

  async start(onSample: Sample, onLost: () => void, debug?: HTMLElement) {
    this.stop()
    const serial = this.serial
    const active = () => serial === this.serial
    this.state = 'requesting camera'
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Webcam requires HTTPS or localhost')
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 25, max: 30 } },
        audio: false,
      })
      if (!active()) {
        stream.getTracks().forEach(track => track.stop())
        return
      }
      this.stream = stream
      const video = document.createElement('video')
      this.video = video
      video.muted = true
      video.playsInline = true
      video.srcObject = stream
      await video.play()
      if (!active()) return
      this.state = 'loading model'
      const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision')
      const simd = await FilesetResolver.isSimdSupported()
      if (!active()) return
      const files: Files = {
        wasmLoaderPath: asset(simd ? simdJs : scalarJs),
        wasmBinaryPath: asset(simd ? simdWasm : scalarWasm),
      }
      const model = asset(`${trackingRoot}hand_landmarker.task`)
      let busy = false
      let seen = false
      let lastSeen = 0
      const lose = () => {
        if (seen) onLost()
        this.gesture.reset()
        seen = false
      }
      const receive = (points: Landmark[], ms: number) => {
        busy = false
        if (!active() || document.hidden) return
        this.inferenceMs = ms
        const sample = this.gesture.sample(points, video.videoWidth / video.videoHeight)
        if (sample) {
          seen = true
          lastSeen = performance.now()
          this.state = sample.pinched ? 'pinching' : 'tracking'
          onSample(sample.x, sample.y, sample.pinched)
        } else {
          this.state = 'looking for hand'
          if (performance.now() - lastSeen > 220) lose()
        }
        this.drawDebug(video, points)
      }
      const fail = (error: unknown) => {
        if (!active()) return
        console.warn('Hand tracking stopped', error)
        lose()
        this.stop()
        this.state = 'unavailable'
      }
      if (typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap === 'function') {
        try {
          const worker = new Worker(asset(`${trackingRoot}hand-worker.js`))
          this.worker = worker
          await new Promise<void>((resolve, reject) => {
            this.cancelInit = () => reject(new Error('Hand tracking cancelled'))
            worker.onmessage = ({ data }) => data.type === 'ready' ? resolve() : reject(new Error(data.message))
            worker.onerror = event => reject(new Error(event.message))
            worker.postMessage({ type: 'init', files, model, library: asset(visionUrl) })
          })
          if (!active()) return
          worker.onmessage = ({ data }) => data.type === 'result' ? receive(data.points, data.ms) : fail(data.message)
          worker.onerror = event => fail(event.message)
        } catch (error) {
          if (!active()) return
          this.worker?.terminate()
          this.worker = undefined
          console.info('Using main-thread hand tracking', error)
        } finally {
          if (active()) this.cancelInit = undefined
        }
      }
      if (!this.worker) {
        const create = (delegate: 'GPU' | 'CPU') => HandLandmarker.createFromOptions(files, {
          baseOptions: { modelAssetPath: model, delegate }, runningMode: 'VIDEO', numHands: 1,
        })
        const detector = await create('GPU').catch(() => create('CPU'))
        if (!active()) { detector.close(); return }
        this.detector = detector
      }
      if (debug) {
        this.debugView = document.createElement('canvas')
        this.debugView.width = 240
        this.debugView.height = Math.round(240 * video.videoHeight / video.videoWidth)
        this.debugView.style.cssText = 'width:100%;height:auto;display:block'
        debug.append(this.debugView)
      }
      this.state = 'looking for hand'
      let lastTime = -1
      let lastFresh = performance.now()
      const frame = async () => {
        if (!active()) return
        this.timer = window.setTimeout(frame, document.hidden ? 250 : 40)
        if (document.hidden || performance.now() - lastFresh > 350) lose()
        if (document.hidden || busy || video.readyState < 2 || video.currentTime === lastTime) return
        lastTime = video.currentTime
        lastFresh = performance.now()
        busy = true
        try {
          if (this.worker) {
            const bitmap = await createImageBitmap(video)
            if (!active()) { bitmap.close(); return }
            this.worker.postMessage({ type: 'frame', time: lastFresh, bitmap }, [bitmap])
          } else if (this.detector) {
            const result = this.detector.detectForVideo(video, lastFresh)
            receive(result.landmarks[0] ?? [], performance.now() - lastFresh)
          }
        } catch (error) { fail(error) }
      }
      stream.getVideoTracks()[0].onended = () => fail('Camera disconnected')
      void frame()
    } catch (error) {
      if (!active()) return
      this.stop()
      this.state = 'unavailable'
      throw error
    }
  }

  private drawDebug(video: HTMLVideoElement, points: Landmark[]) {
    const canvas = this.debugView
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const { width, height } = canvas
    ctx.save()
    ctx.translate(width, 0)
    ctx.scale(-1, 1)
    ctx.drawImage(video, 0, 0, width, height)
    ctx.restore()
    ctx.fillStyle = '#b8ffc0'
    for (const p of points) {
      ctx.beginPath()
      ctx.arc((1 - p.x) * width, p.y * height, 2, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = '#111c'
    ctx.fillRect(0, height - 18, width, 18)
    ctx.fillStyle = '#fff'
    ctx.font = '11px monospace'
    ctx.fillText(`${this.state} · ${this.inferenceMs.toFixed(1)} ms`, 5, height - 5)
  }

  stop() {
    this.serial++
    this.cancelInit?.()
    this.cancelInit = undefined
    clearTimeout(this.timer)
    this.stream?.getTracks().forEach(track => { track.onended = null; track.stop() })
    this.stream = undefined
    if (this.video) { this.video.pause(); this.video.srcObject = null }
    this.video = undefined
    this.worker?.terminate()
    this.worker = undefined
    this.detector?.close()
    this.detector = undefined
    this.debugView?.remove()
    this.debugView = undefined
    this.gesture.reset()
    this.state = 'idle'
  }
}
