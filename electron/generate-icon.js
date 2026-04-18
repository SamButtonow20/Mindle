// Generates a 256x256 ICO file for Motherloot
const fs = require('fs')
const path = require('path')

function createIco(size) {
  const bmpDataSize = 40 + size * size * 4

  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(1, 4)

  const dirEntry = Buffer.alloc(16)
  dirEntry.writeUInt8(0, 0)        // 0 = 256
  dirEntry.writeUInt8(0, 1)        // 0 = 256
  dirEntry.writeUInt8(0, 2)
  dirEntry.writeUInt8(0, 3)
  dirEntry.writeUInt16LE(1, 4)
  dirEntry.writeUInt16LE(32, 6)
  dirEntry.writeUInt32LE(bmpDataSize, 8)
  dirEntry.writeUInt32LE(22, 12)

  const bmpHeader = Buffer.alloc(40)
  bmpHeader.writeUInt32LE(40, 0)
  bmpHeader.writeInt32LE(size, 4)
  bmpHeader.writeInt32LE(size * 2, 8)
  bmpHeader.writeUInt16LE(1, 12)
  bmpHeader.writeUInt16LE(32, 14)
  bmpHeader.writeUInt32LE(0, 16)
  bmpHeader.writeUInt32LE(size * size * 4, 20)

  const pixels = Buffer.alloc(size * size * 4)

  // Colors (BGRA)
  const bg     = [0x0f, 0x06, 0x06, 0xff]
  const dark   = [0x1a, 0x1a, 0x2e, 0xff]
  const gold   = [0x32, 0xa8, 0xe4, 0xff]
  const amber  = [0x00, 0x88, 0xff, 0xff]
  const white  = [0xff, 0xff, 0xff, 0xff]

  const cx = size / 2
  const cy = size / 2
  const r  = size * 0.42

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const by  = size - 1 - y
      const idx = (by * size + x) * 4
      const dx  = x - cx
      const dy  = y - cy
      const dist = Math.sqrt(dx * dx + dy * dy)

      let col = bg

      // Circular background
      if (dist < r) col = dark

      // Outer ring
      if (dist >= r - 4 && dist < r) col = gold

      // Pickaxe handle: diagonal stroke, SW to NE
      const norm = (dx - dy) / Math.sqrt(2)
      const along = (dx + dy) / Math.sqrt(2)
      if (Math.abs(norm) < size * 0.04 && along > -size * 0.1 && along < size * 0.3) col = gold

      // Pickaxe head: horizontal bar top-left of center
      const hx = x - cx * 0.55
      const hy = y - cy * 0.55
      if (hy > -size * 0.18 && hy < -size * 0.06 && hx > -size * 0.32 && hx < size * 0.08) col = amber

      // Pick tips (left and bottom-right)
      if (hy > -size * 0.22 && hy < -size * 0.14 && hx > -size * 0.38 && hx < -size * 0.28) col = white
      if (hy > size * 0.08 && hy < size * 0.16 && hx > size * 0.14 && hx < size * 0.24) col = white

      // Glow dot center
      if (dist < size * 0.06) col = amber

      pixels.writeUInt8(col[0], idx)
      pixels.writeUInt8(col[1], idx + 1)
      pixels.writeUInt8(col[2], idx + 2)
      pixels.writeUInt8(col[3], idx + 3)
    }
  }

  return Buffer.concat([header, dirEntry, bmpHeader, pixels])
}

fs.writeFileSync(path.join(__dirname, 'icon.ico'), createIco(256))
console.log('256x256 icon.ico generated')
