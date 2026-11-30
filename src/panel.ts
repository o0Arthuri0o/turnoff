// Preserve the original photograph's aspect ratio. Outside the negative,
// continue the enamel with a clean patch sampled at the same scale.
export const wallHeight = 4

export function photographicWall(photo: HTMLImageElement) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  const h = Math.round(canvas.width * photo.height / photo.width)
  canvas.height = h * wallHeight
  const ctx = canvas.getContext('2d')!
  const top = (canvas.height - h) / 2
  const enamel = ctx.createLinearGradient(0, top - h, 0, top + h * 2)
  enamel.addColorStop(0, '#a99988')
  enamel.addColorStop(.38, '#c6b4a5')
  enamel.addColorStop(.7, '#948478')
  enamel.addColorStop(1, '#71635a')
  ctx.fillStyle = enamel
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  const tile = document.createElement('canvas')
  tile.width = tile.height = 192
  const patch = tile.getContext('2d')!
  for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
    patch.save()
    patch.translate(96, 96)
    patch.scale(dx, dy)
    patch.drawImage(photo, photo.width*.08, photo.height*.65, photo.width*96/1024, photo.width*96/1024, 0, 0, 96, 96)
    patch.restore()
  }
  ctx.fillStyle = ctx.createPattern(tile, 'repeat')!
  ctx.globalCompositeOperation = 'soft-light'
  ctx.globalAlpha = .55
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1

  const center = document.createElement('canvas')
  center.width = canvas.width
  center.height = h
  const image = center.getContext('2d')!
  image.drawImage(photo, 0, 0, center.width, h)
  const fade = image.createLinearGradient(0, 0, 0, h)
  fade.addColorStop(0, 'transparent')
  fade.addColorStop(.045, 'black')
  fade.addColorStop(.87, 'black')
  fade.addColorStop(1, 'transparent')
  image.globalCompositeOperation = 'destination-in'
  image.fillStyle = fade
  image.fillRect(0, 0, center.width, h)
  ctx.drawImage(center, 0, top)
  return canvas
}
