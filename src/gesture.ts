export interface Landmark {
  x: number
  y: number
  z?: number
}

export interface GestureSettings {
  pinchOn: number
  pinchOff: number
  smoothing: number
}

export const defaultGesture: GestureSettings = { pinchOn: 0.31, pinchOff: 0.48, smoothing: 0.56 }

export class GestureDetector {
  private pointer?: { x: number; y: number }
  private pinched = false

  constructor(readonly settings: GestureSettings = { ...defaultGesture }) {}

  reset() {
    this.pointer = undefined
    this.pinched = false
  }

  sample(points: readonly Landmark[], aspect = 1) {
    if (points.length !== 21) return
    const distance = (a: number, b: number) => Math.hypot(
      (points[a].x - points[b].x) * aspect, points[a].y - points[b].y,
    )
    const palm = (distance(0, 9) + distance(5, 17)) / 2
    if (!Number.isFinite(palm) || palm < 0.005) return
    const ratio = distance(4, 8) / palm
    const x = Math.min(1, Math.max(0, 1 - (points[4].x + points[8].x) / 2))
    const y = Math.min(1, Math.max(0, (points[4].y + points[8].y) / 2))
    if (!Number.isFinite(x + y + ratio)) return
    const alpha = Math.max(0.05, Math.min(1, this.settings.smoothing))
    this.pointer = this.pointer
      ? { x: this.pointer.x + alpha * (x - this.pointer.x), y: this.pointer.y + alpha * (y - this.pointer.y) }
      : { x, y }
    this.pinched = ratio < (this.pinched ? Math.max(this.settings.pinchOff, this.settings.pinchOn + 0.01) : this.settings.pinchOn)
    return { ...this.pointer, pinched: this.pinched, ratio }
  }
}
