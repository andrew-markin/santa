// Draws the app icon and writes the PNG files a PWA needs (plus the Apple touch icon) to
// public/icons/. No image libraries: the shapes are simple, so the picture is a function of
// coordinates, sampled 4×4 per pixel for smooth edges and encoded as PNG by hand.
// Run: npm run icons

import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { deflateSync } from 'node:zlib'

// A gift box on a deep green background: a cream box with a red ribbon and a bow
const COLORS = {
  background: [22, 101, 52], // green-800
  box: [255, 246, 227], // orange-50, a warm cream
  ribbon: [220, 38, 38] // red-600
}

// Coordinates are fractions of the icon's side, x to the right, y down
function colorAt(x, y) {
  const { background, box, ribbon } = COLORS
  // The bow: two loops and a knot that reaches down to the lid
  if (circle(x, y, 0.39, 0.28, 0.09) || circle(x, y, 0.61, 0.28, 0.09)) return ribbon
  if (roundRect(x, y, 0.5, 0.33, 0.055, 0.09, 0.02)) return ribbon
  if (roundRect(x, y, 0.5, 0.585, 0.27, 0.195, 0.05)) {
    // The ribbon runs down the middle of the box
    return Math.abs(x - 0.5) < 0.06 ? ribbon : box
  }
  return background
}

const roundRect = (x, y, cx, cy, hw, hh, r) =>
  Math.abs(x - cx) < hw && Math.abs(y - cy) < hh
    ? Math.hypot(
        Math.max(0, Math.abs(x - cx) - (hw - r)),
        Math.max(0, Math.abs(y - cy) - (hh - r))
      ) < r
    : false

const circle = (x, y, cx, cy, r) => Math.hypot(x - cx, y - cy) < r

function render(size) {
  const rgba = Buffer.alloc(size * size * 4)
  const samples = 4 // per axis
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const sum = [0, 0, 0]
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const c = colorAt((px + (sx + 0.5) / samples) / size, (py + (sy + 0.5) / samples) / size)
          sum[0] += c[0]
          sum[1] += c[1]
          sum[2] += c[2]
        }
      }
      const n = samples * samples
      rgba.set(
        [Math.round(sum[0] / n), Math.round(sum[1] / n), Math.round(sum[2] / n), 255],
        (py * size + px) * 4
      )
    }
  }
  return rgba
}

// Minimal PNG encoding: 8-bit RGBA, no interlace, one zlib-compressed IDAT
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function crc32(buffer) {
  let crc = 0xffffffff
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const name = Buffer.from(type, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([name, data])))
  return Buffer.concat([length, name, data, crc])
}

function png(size, rgba) {
  // Each row starts with the filter type 0 (none)
  const stride = size * 4
  const raw = Buffer.alloc((stride + 1) * size)
  for (let y = 0; y < size; y++) rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header.set([8, 6, 0, 0, 0], 8)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ])
}

// Full-bleed pictures serve both as regular and as maskable icons
const outDir = resolve('public/icons')
mkdirSync(outDir, { recursive: true })
for (const [name, size] of [
  ['icon-192.png', 192],
  ['icon-512.png', 512],
  ['maskable-512.png', 512],
  ['apple-touch-icon.png', 180]
]) {
  writeFileSync(resolve(outDir, name), png(size, render(size)))
  console.info(`public/icons/${name} (${size}×${size})`)
}
