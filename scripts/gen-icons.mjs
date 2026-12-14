// 生成 PWA 图标：暖米色底 + 深色圆角方块 + 三根书脊（无外部图形依赖）
import { PNG } from 'pngjs'
import fs from 'node:fs'
import path from 'node:path'

const outDir = path.resolve(process.cwd(), 'public/icons')
fs.mkdirSync(outDir, { recursive: true })

function inRRect(px, py, x0, y0, x1, y1, r) {
  if (px < x0 || px > x1 || py < y0 || py > y1) return false
  const cx = Math.max(x0 + r, Math.min(x1 - r, px))
  const cy = Math.max(y0 + r, Math.min(y1 - r, py))
  const dx = px - cx, dy = py - cy
  return dx * dx + dy * dy <= r * r
}

function draw(size) {
  const png = new PNG({ width: size, height: size })
  const s = size / 512
  const bg = [242, 237, 227, 255]
  const dark = [38, 34, 27, 255]
  const cream = [242, 237, 227, 255]
  const bars = [
    [148, 152, 196, 364],
    [232, 122, 280, 364],
    [316, 152, 364, 364]
  ]
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (size * y + x) << 2
      let c = bg
      if (inRRect(x, y, 80 * s, 80 * s, 432 * s, 432 * s, 72 * s)) {
        c = dark
        for (const [bx0, by0, bx1, by1] of bars) {
          if (inRRect(x, y, bx0 * s, by0 * s, bx1 * s, by1 * s, 18 * s)) c = cream
        }
      }
      png.data[i] = c[0]; png.data[i + 1] = c[1]; png.data[i + 2] = c[2]; png.data[i + 3] = c[3]
    }
  }
  return png
}

for (const [name, size] of [
  ['icon-192.png', 192],
  ['icon-512.png', 512],
  ['apple-touch-icon.png', 180]
]) {
  fs.writeFileSync(path.join(outDir, name), PNG.sync.write(draw(size)))
}
console.log('icons ->', fs.readdirSync(outDir).join(', '))
