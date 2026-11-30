// A classic worker lets MediaPipe load its matching WASM glue with importScripts.
let detector
self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'init') {
      const { HandLandmarker } = await import(data.library)
      const create = delegate => HandLandmarker.createFromOptions(data.files, {
        baseOptions: { modelAssetPath: data.model, delegate },
        runningMode: 'VIDEO',
        numHands: 1,
      })
      detector = await create('GPU').catch(() => create('CPU'))
      self.postMessage({ type: 'ready' })
    } else if (data.type === 'frame') {
      const start = performance.now()
      try {
        const result = detector.detectForVideo(data.bitmap, data.time)
        self.postMessage({ type: 'result', points: result.landmarks[0] || [], ms: performance.now() - start })
      } finally {
        data.bitmap.close()
      }
    }
  } catch (error) {
    self.postMessage({ type: 'error', message: String(error) })
  }
}
