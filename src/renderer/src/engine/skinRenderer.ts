import type { SkinDefinition, OwnedSkin, ItemType } from '../data/skins'
import { getSkinById } from '../data/skins'

// Seeded PRNG so pattern index always produces the same visual
export function seededRandom(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff
    return (s >>> 0) / 0xffffffff
  }
}

function hexToRgb(hex: string) {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return { r, g, b }
}

function lerpColor(c1: string, c2: string, t: number): string {
  const a = hexToRgb(c1)
  const b = hexToRgb(c2)
  const r = Math.round(a.r + (b.r - a.r) * t)
  const g = Math.round(a.g + (b.g - a.g) * t)
  const bl = Math.round(a.b + (b.b - a.b) * t)
  return `rgb(${r},${g},${bl})`
}

// Perlin-like noise using seeded random
function smoothNoise(x: number, y: number, rand: () => number): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = x - xi
  const yf = y - yi
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
  const lerp = (a: number, b: number, t: number) => a + t * (b - a)

  // Pseudo-gradient using seeded rand — consistent per pixel
  const g = (ix: number, iy: number) => {
    const s = seededRandom((ix * 49632 + iy * 325176) ^ 0xdeadbeef)
    return s() * 2 - 1
  }
  return lerp(
    lerp(g(xi, yi), g(xi + 1, yi), fade(xf)),
    lerp(g(xi, yi + 1), g(xi + 1, yi + 1), fade(xf)),
    fade(yf)
  )
}

// ─── Pattern Algorithms ───────────────────────────────────────────────────────

function drawNoise(ctx: CanvasRenderingContext2D, w: number, h: number, colors: string[], patternIndex: number) {
  const rand = seededRandom(patternIndex)
  const scale = 0.05 + rand() * 0.08
  const imageData = ctx.createImageData(w, h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const n = (smoothNoise(x * scale, y * scale, rand) + 1) / 2
      const c1 = colors[0]
      const c2 = colors[Math.min(1, colors.length - 1)]
      const rgb = hexToRgb(lerpColor(colors[0], colors[colors.length - 1], n))
      const idx = (y * w + x) * 4
      imageData.data[idx] = rgb.r
      imageData.data[idx + 1] = rgb.g
      imageData.data[idx + 2] = rgb.b
      imageData.data[idx + 3] = 255
    }
  }
  ctx.putImageData(imageData, 0, 0)
}

function drawGradient(ctx: CanvasRenderingContext2D, w: number, h: number, colors: string[], patternIndex: number) {
  const rand = seededRandom(patternIndex)
  const angle = rand() * Math.PI * 2
  const x0 = Math.cos(angle) * w * 0.5 + w * 0.5
  const y0 = Math.sin(angle) * h * 0.5 + h * 0.5
  const grad = ctx.createLinearGradient(x0, y0, w - x0, h - y0)
  colors.forEach((c, i) => grad.addColorStop(i / (colors.length - 1), c))
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)
}

function drawStripe(ctx: CanvasRenderingContext2D, w: number, h: number, colors: string[], patternIndex: number) {
  const rand = seededRandom(patternIndex)
  const stripeCount = 4 + Math.floor(rand() * 8)
  const stripeW = w / stripeCount
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = colors[i % colors.length]
    ctx.fillRect(i * stripeW, 0, stripeW, h)
  }
}

function drawFracture(ctx: CanvasRenderingContext2D, w: number, h: number, colors: string[], patternIndex: number) {
  const rand = seededRandom(patternIndex)
  ctx.fillStyle = colors[0]
  ctx.fillRect(0, 0, w, h)
  const lines = 8 + Math.floor(rand() * 10)
  for (let i = 0; i < lines; i++) {
    ctx.beginPath()
    ctx.moveTo(rand() * w, rand() * h)
    ctx.lineTo(rand() * w, rand() * h)
    ctx.strokeStyle = colors[1 + (i % (colors.length - 1))]
    ctx.lineWidth = 1 + rand() * 3
    ctx.stroke()
  }
}

function drawGem(ctx: CanvasRenderingContext2D, w: number, h: number, colors: string[], patternIndex: number) {
  const rand = seededRandom(patternIndex)
  ctx.fillStyle = colors[0]
  ctx.fillRect(0, 0, w, h)
  const facets = 6 + Math.floor(rand() * 6)
  const cx = w / 2
  const cy = h / 2
  const r = Math.min(w, h) * 0.45
  for (let i = 0; i < facets; i++) {
    const a1 = (i / facets) * Math.PI * 2
    const a2 = ((i + 1) / facets) * Math.PI * 2
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r)
    ctx.lineTo(cx + Math.cos(a2) * r, cy + Math.sin(a2) * r)
    ctx.closePath()
    const t = rand()
    ctx.fillStyle = lerpColor(colors[i % colors.length], colors[(i + 1) % colors.length], t)
    ctx.fill()
  }
}

function drawFlame(ctx: CanvasRenderingContext2D, w: number, h: number, colors: string[], patternIndex: number) {
  const rand = seededRandom(patternIndex)
  ctx.fillStyle = colors[0]
  ctx.fillRect(0, 0, w, h)
  const grad = ctx.createLinearGradient(0, h, 0, 0)
  colors.forEach((c, i) => grad.addColorStop(i / (colors.length - 1), c))
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)
  // Add flame tongues using bezier curves
  for (let i = 0; i < 5 + Math.floor(rand() * 4); i++) {
    const fx = rand() * w
    const fh = h * (0.3 + rand() * 0.5)
    ctx.beginPath()
    ctx.moveTo(fx, h)
    ctx.bezierCurveTo(fx - 20, h - fh * 0.4, fx + 20, h - fh * 0.7, fx + (rand() - 0.5) * 30, h - fh)
    ctx.strokeStyle = colors[colors.length - 1]
    ctx.lineWidth = 2 + rand() * 4
    ctx.globalAlpha = 0.4
    ctx.stroke()
    ctx.globalAlpha = 1
  }
}

function drawAurora(ctx: CanvasRenderingContext2D, w: number, h: number, colors: string[], patternIndex: number) {
  const rand = seededRandom(patternIndex)
  ctx.fillStyle = '#000011'
  ctx.fillRect(0, 0, w, h)
  for (let i = 0; i < colors.length; i++) {
    const grad = ctx.createLinearGradient(0, 0, w, h)
    grad.addColorStop(0, 'transparent')
    grad.addColorStop(rand(), colors[i] + '88')
    grad.addColorStop(1, 'transparent')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)
  }
}

function drawRust(ctx: CanvasRenderingContext2D, w: number, h: number, colors: string[], patternIndex: number) {
  const rand = seededRandom(patternIndex)
  ctx.fillStyle = colors[0]
  ctx.fillRect(0, 0, w, h)
  for (let i = 0; i < 40; i++) {
    const x = rand() * w
    const y = rand() * h
    const r = 3 + rand() * 12
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r)
    grad.addColorStop(0, colors[1] || '#8b4513')
    grad.addColorStop(1, 'transparent')
    ctx.fillStyle = grad
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
}

function drawVein(ctx: CanvasRenderingContext2D, w: number, h: number, colors: string[], patternIndex: number) {
  const rand = seededRandom(patternIndex)
  ctx.fillStyle = colors[0]
  ctx.fillRect(0, 0, w, h)
  const veins = 3 + Math.floor(rand() * 4)
  for (let v = 0; v < veins; v++) {
    let x = rand() * w
    let y = rand() * h
    ctx.beginPath()
    ctx.moveTo(x, y)
    const steps = 10 + Math.floor(rand() * 10)
    for (let s = 0; s < steps; s++) {
      x += (rand() - 0.5) * 20
      y += (rand() - 0.5) * 20
      ctx.lineTo(x, y)
    }
    ctx.strokeStyle = colors[1 + (v % (colors.length - 1))]
    ctx.lineWidth = 1 + rand() * 3
    ctx.stroke()
  }
}

function drawRune(ctx: CanvasRenderingContext2D, w: number, h: number, colors: string[], patternIndex: number) {
  const rand = seededRandom(patternIndex)
  const grad = ctx.createLinearGradient(0, 0, w, h)
  grad.addColorStop(0, colors[0])
  grad.addColorStop(1, colors[colors.length - 1])
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)
  // Draw rune-like symbols
  ctx.strokeStyle = colors[1] || '#ffdd00'
  ctx.lineWidth = 2
  const runes = 3 + Math.floor(rand() * 4)
  for (let r = 0; r < runes; r++) {
    const rx = (rand() * 0.6 + 0.2) * w
    const ry = (rand() * 0.6 + 0.2) * h
    const rs = 8 + rand() * 12
    ctx.beginPath()
    ctx.moveTo(rx, ry - rs)
    ctx.lineTo(rx, ry + rs)
    ctx.moveTo(rx - rs * 0.5, ry - rs * 0.3)
    ctx.lineTo(rx + rs * 0.5, ry - rs * 0.3)
    ctx.moveTo(rx - rs * 0.4, ry + rs * 0.1)
    ctx.lineTo(rx + rs * 0.4, ry + rs * 0.5)
    ctx.globalAlpha = 0.7 + rand() * 0.3
    ctx.stroke()
    ctx.globalAlpha = 1
  }
}

// ─── Wear Overlay ─────────────────────────────────────────────────────────────

function applyWear(ctx: CanvasRenderingContext2D, w: number, h: number, float: number) {
  if (float < 0.07) return
  const rand = seededRandom(Math.floor(float * 10000))
  const scratchCount = Math.floor(float * 40)
  ctx.save()
  ctx.globalAlpha = float * 0.6
  ctx.strokeStyle = '#000000'
  for (let i = 0; i < scratchCount; i++) {
    const x1 = rand() * w
    const y1 = rand() * h
    const len = 5 + rand() * 20
    const angle = rand() * Math.PI
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x1 + Math.cos(angle) * len, y1 + Math.sin(angle) * len)
    ctx.lineWidth = 0.5 + rand()
    ctx.stroke()
  }
  // Dirt overlay
  if (float > 0.15) {
    ctx.globalAlpha = (float - 0.15) * 0.5
    ctx.fillStyle = '#3a2a10'
    for (let i = 0; i < Math.floor(float * 20); i++) {
      ctx.fillRect(rand() * w, rand() * h, rand() * 8, rand() * 8)
    }
  }
  ctx.restore()
}

// ─── Main Render Function ─────────────────────────────────────────────────────

export function renderSkin(
  canvas: HTMLCanvasElement,
  skin: SkinDefinition,
  float: number,
  patternIndex: number
) {
  const ctx = canvas.getContext('2d')!
  const { width: w, height: h } = canvas
  ctx.clearRect(0, 0, w, h)

  switch (skin.patternAlgo) {
    case 'noise':    drawNoise(ctx, w, h, skin.colors, patternIndex); break
    case 'gradient': drawGradient(ctx, w, h, skin.colors, patternIndex); break
    case 'stripe':   drawStripe(ctx, w, h, skin.colors, patternIndex); break
    case 'fracture': drawFracture(ctx, w, h, skin.colors, patternIndex); break
    case 'gem':      drawGem(ctx, w, h, skin.colors, patternIndex); break
    case 'flame':    drawFlame(ctx, w, h, skin.colors, patternIndex); break
    case 'aurora':   drawAurora(ctx, w, h, skin.colors, patternIndex); break
    case 'rust':     drawRust(ctx, w, h, skin.colors, patternIndex); break
    case 'vein':     drawVein(ctx, w, h, skin.colors, patternIndex); break
    case 'rune':     drawRune(ctx, w, h, skin.colors, patternIndex); break
  }

  applyWear(ctx, w, h, float)
}

export function renderOwnedSkin(canvas: HTMLCanvasElement, owned: OwnedSkin) {
  const skin = getSkinById(owned.skinId)
  if (!skin) return
  renderSkin(canvas, skin, owned.float, owned.patternIndex)
}

// ─── Item-shape rendering ─────────────────────────────────────────────────────
// Renders the skin pattern clipped to a recognizable item silhouette

function getItemPath(itemType: ItemType, w: number, h: number): Path2D {
  const cx = w / 2, cy = h / 2
  const p = new Path2D()

  switch (itemType) {
    case 'helmet': {
      // Hard hat: dome arc + flat brim
      const domeR = w * 0.37
      const brY   = cy * 0.96
      p.arc(cx, brY - domeR * 0.6, domeR, Math.PI, 0, false)
      p.lineTo(cx + domeR, brY + h * 0.10)
      p.lineTo(cx + w * 0.44, brY + h * 0.10)
      p.lineTo(cx + w * 0.44, brY + h * 0.22)
      p.lineTo(cx - w * 0.44, brY + h * 0.22)
      p.lineTo(cx - w * 0.44, brY + h * 0.10)
      p.lineTo(cx - domeR, brY + h * 0.10)
      p.closePath()
      // Helmet light bump on top
      const lp = new Path2D()
      lp.rect(cx - w * 0.16, cy * 0.14, w * 0.32, h * 0.12)
      return mergePathsUnion(p, lp, w, h)
    }

    case 'pickaxe': {
      // Classic double-headed pickaxe silhouette, angled
      p.moveTo(cx - w * 0.1, cy + h * 0.44)    // handle bottom-left
      p.lineTo(cx + w * 0.0, cy + h * 0.10)    // handle center
      p.lineTo(cx + w * 0.1, cy + h * 0.44)    // handle bottom-right
      p.closePath()
      // Pick head
      const ph = new Path2D()
      ph.moveTo(cx - w * 0.45, cy - h * 0.10)  // left spike base
      ph.lineTo(cx - w * 0.48, cy - h * 0.30)  // left spike tip
      ph.lineTo(cx - w * 0.34, cy - h * 0.25)  // left spike back
      ph.lineTo(cx - w * 0.08, cy - h * 0.04)  // center left
      ph.lineTo(cx + w * 0.08, cy - h * 0.04)  // center right
      ph.lineTo(cx + w * 0.34, cy - h * 0.25)  // right spike back
      ph.lineTo(cx + w * 0.48, cy - h * 0.30)  // right spike tip
      ph.lineTo(cx + w * 0.45, cy - h * 0.10)  // right spike base
      ph.quadraticCurveTo(cx, cy + h * 0.06, cx - w * 0.45, cy - h * 0.10)
      ph.closePath()
      return mergePathsUnion(p, ph, w, h)
    }

    case 'lantern': {
      const bw = w * 0.52, bh = h * 0.50
      const bx = cx - bw / 2, by = cy - bh / 2 + h * 0.06
      // Chain hook
      p.arc(cx, by - h * 0.11, w * 0.055, Math.PI, 0)
      p.lineTo(cx + w * 0.055, by - h * 0.02)
      // Top cap
      p.lineTo(cx + bw * 0.65, by)
      p.lineTo(cx + bw / 2, by + bh * 0.09)
      // Body right side
      p.lineTo(cx + bw / 2, by + bh * 0.91)
      // Bottom cap
      p.lineTo(cx + bw * 0.65, by + bh)
      p.lineTo(cx + bw * 0.65, by + bh + h * 0.06)
      p.lineTo(cx - bw * 0.65, by + bh + h * 0.06)
      p.lineTo(cx - bw * 0.65, by + bh)
      p.lineTo(cx - bw / 2, by + bh * 0.91)
      // Body left side
      p.lineTo(cx - bw / 2, by + bh * 0.09)
      // Top cap left
      p.lineTo(cx - bw * 0.65, by)
      p.lineTo(cx - w * 0.055, by - h * 0.02)
      p.closePath()
      break
    }

    case 'gloves': {
      // Palm/fist body
      const px = cx - w * 0.30, pw = w * 0.60
      const py = cy - h * 0.10, ph2 = h * 0.52
      p.roundRect(px, py, pw, ph2, 8)
      // Four fingers
      const fw = pw * 0.20, fh = h * 0.24, fy = py - fh + 5
      for (let i = 0; i < 4; i++) {
        const fp = new Path2D()
        fp.roundRect(px + i * (fw + 3), fy, fw, fh + 5, 5)
        p.addPath(fp)
      }
      // Thumb
      const tp = new Path2D()
      tp.roundRect(cx + w * 0.27, cy - h * 0.08, w * 0.12, h * 0.22, 6)
      p.addPath(tp)
      break
    }

    case 'vest': {
      // Vest torso: wider at bottom, V-neck collar
      p.moveTo(cx - w * 0.38, cy - h * 0.42)   // left shoulder
      p.lineTo(cx - w * 0.44, cy + h * 0.44)   // left hem
      p.lineTo(cx + w * 0.44, cy + h * 0.44)   // right hem
      p.lineTo(cx + w * 0.38, cy - h * 0.42)   // right shoulder
      // Right collar edge
      p.lineTo(cx + w * 0.12, cy - h * 0.22)
      // V-neck dip
      p.lineTo(cx, cy - h * 0.02)
      // Left collar edge
      p.lineTo(cx - w * 0.12, cy - h * 0.22)
      p.closePath()
      // Left armhole cutout — approximate with a rectangle inset
      break
    }
  }
  return p
}

// Simple helper: overlay two paths by drawing both (no real boolean union needed)
function mergePathsUnion(p1: Path2D, p2: Path2D, _w: number, _h: number): Path2D {
  const combined = new Path2D()
  combined.addPath(p1)
  combined.addPath(p2)
  return combined
}

export function renderItemWithSkin(
  canvas: HTMLCanvasElement,
  skin: SkinDefinition,
  float: number,
  patternIndex: number
) {
  const ctx = canvas.getContext('2d')!
  const { width: w, height: h } = canvas
  ctx.clearRect(0, 0, w, h)

  // Dark background
  ctx.fillStyle = '#0e0c18'
  ctx.fillRect(0, 0, w, h)

  const path = getItemPath(skin.itemType, w, h)
  const rarityColor = skin.rarity === 'mythic' ? '#e4ae33' : '#888'

  // Subtle background glow behind item
  ctx.save()
  ctx.shadowColor = rarityColor
  ctx.shadowBlur = 18
  ctx.fillStyle = rarityColor + '22'
  ctx.fill(path)
  ctx.restore()

  // Draw skin pattern into an offscreen canvas, then clip to item shape
  const offscreen = document.createElement('canvas')
  offscreen.width = w; offscreen.height = h
  renderSkin(offscreen, skin, float, patternIndex)

  ctx.save()
  ctx.clip(path)
  ctx.drawImage(offscreen, 0, 0)
  ctx.restore()

  // Rarity-colored outline
  ctx.strokeStyle = rarityColor
  ctx.lineWidth = 2
  ctx.stroke(path)

  // Thin inner highlight
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'
  ctx.lineWidth = 1
  ctx.stroke(path)
}

export function renderOwnedSkinAsItem(canvas: HTMLCanvasElement, owned: OwnedSkin) {
  const skin = getSkinById(owned.skinId)
  if (!skin) return
  renderItemWithSkin(canvas, skin, owned.float, owned.patternIndex)
}
