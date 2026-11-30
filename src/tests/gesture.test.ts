import { describe, expect, it } from 'vitest'
import { GestureDetector, type Landmark } from '../gesture'

function syntheticHand(gap: number, scale = 1, left = false): Landmark[] {
  const coords = Array.from({ length: 21 }, () => ({ x: 0, y: 0 }))
  coords[0] = { x: 0, y: 0.2 }
  coords[5] = { x: -0.1, y: 0 }
  coords[17] = { x: 0.1, y: 0 }
  coords[4] = { x: -gap / 2, y: -0.1 }
  coords[8] = { x: gap / 2, y: -0.1 }
  return coords.map(({ x, y }) => ({ x: 0.3 + x * scale * (left ? -1 : 1), y: 0.5 + y * scale }))
}

describe('local hand gesture', () => {
  it('mirrors the midpoint for either hand at different distances', () => {
    for (const scale of [0.4, 1, 1.4]) {
      for (const left of [true, false]) {
        const sample = new GestureDetector().sample(syntheticHand(0.04, scale, left))!
        expect(sample.x).toBeCloseTo(0.7)
        expect(sample.y).toBeCloseTo(0.5 - 0.1 * scale)
        expect(sample.pinched).toBe(true)
      }
    }
  })

  it('keeps a pinch through the hysteresis band and releases cleanly', () => {
    const detector = new GestureDetector()
    expect([0.08, 0.04, 0.08, 0.12, 0.08].map(gap =>
      detector.sample(syntheticHand(gap))!.pinched,
    )).toEqual([false, true, true, false, false])
    detector.sample(syntheticHand(0.04))
    detector.reset()
    expect(detector.sample(syntheticHand(0.08))!.pinched).toBe(false)
  })

  it('compensates for video aspect ratio and rejects invalid input', () => {
    const detector = new GestureDetector()
    const points = syntheticHand(0.04)
    const baseline = detector.sample(points)!.ratio
    expect(detector.sample(points.map(p => ({ ...p, x: p.x / 2 })), 2)!.ratio).toBeCloseTo(baseline)
    expect(detector.sample([])).toBeUndefined()
    expect(detector.sample(Array(21).fill({ x: 0.5, y: 0.5 }))).toBeUndefined()
    points[4].x = NaN
    expect(detector.sample(points)).toBeUndefined()
  })

  it('smooths pointer movement and starts fresh after loss', () => {
    const detector = new GestureDetector()
    detector.sample(syntheticHand(0.04))
    const moved = syntheticHand(0.04).map(p => ({ ...p, x: p.x + 0.2 }))
    const smoothed = detector.sample(moved)!.x
    expect(smoothed).toBeGreaterThan(0.5)
    expect(smoothed).toBeLessThan(0.7)
    detector.reset()
    expect(detector.sample(moved)!.x).toBeCloseTo(0.5)
  })
})
