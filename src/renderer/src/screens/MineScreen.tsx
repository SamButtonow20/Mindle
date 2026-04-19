import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { useGameStore } from '../store/gameStore'
import { getSkinById, RARITY_COLORS } from '../data/skins'
import type { OwnedSkin } from '../data/skins'
import { generateCave, type CaveData, type TileType } from '../engine/caveGen'

// ── Types ─────────────────────────────────────────────────────────────────────

interface PlayerRef {
  x: number; y: number; angle: number
  hp: number; maxHp: number; runOre: number
}

interface Flash { text: string; color: string; born: number }

// ── Constants ─────────────────────────────────────────────────────────────────

const RARITY_ORDER = ['chipped','roughCut','polished','reinforced','masterwork','legendary','mythic'] as const
const FOV = Math.PI / 3  // 60°

// ── Helpers ───────────────────────────────────────────────────────────────────

function lerp(a: number, b: number, t: number) { return a + (b - a) * t }
function fmt(n: number) {
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M'
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K'
  return Math.floor(n).toString()
}

function isSolid(tiles: TileType[][], x: number, y: number): boolean {
  const tx = Math.floor(x), ty = Math.floor(y)
  if (tx < 0 || ty < 0 || ty >= tiles.length || tx >= (tiles[0]?.length ?? 0)) return true
  const t = tiles[ty][tx]
  return t === 'wall' || t === 'ore_s' || t === 'ore_m' || t === 'ore_l' || t === 'exit'
}

// ── Stats ─────────────────────────────────────────────────────────────────────

interface MinerStats {
  oreMultiplier: number; maxHp: number
  pickaxeColor: string; pickaxeName: string
  lanternReach: number; lanternColor: string; gloveColor: string
}

function computeStats(equipped: Record<string, string | null>, inventory: OwnedSkin[]): MinerStats {
  const find = (slot: string) => { const id = equipped[slot]; return id ? inventory.find(i => i.id === id) ?? null : null }
  const axeOwned = find('pickaxe')
  const helOwned = find('helmet')
  const lanOwned = find('lantern')
  const glovOwned= find('gloves')
  const axeSkin  = axeOwned  ? getSkinById(axeOwned.skinId)  : null
  const helSkin  = helOwned  ? getSkinById(helOwned.skinId)  : null
  const lanSkin  = lanOwned  ? getSkinById(lanOwned.skinId)  : null
  const glovSkin = glovOwned ? getSkinById(glovOwned.skinId) : null
  const ai = Math.max(0, axeSkin  ? RARITY_ORDER.indexOf(axeSkin.rarity  as typeof RARITY_ORDER[number]) : 0)
  const hi = Math.max(0, helSkin  ? RARITY_ORDER.indexOf(helSkin.rarity  as typeof RARITY_ORDER[number]) : 0)
  const li = Math.max(0, lanSkin  ? RARITY_ORDER.indexOf(lanSkin.rarity  as typeof RARITY_ORDER[number]) : 0)
  return {
    oreMultiplier: [1.0,1.2,1.5,1.8,2.2,2.8,3.5][ai] ?? 1.0,
    maxHp:         [3,3,4,4,5,5,6][hi] ?? 3,
    pickaxeColor:  axeSkin  ? RARITY_COLORS[axeSkin.rarity]  : '#8847ff',
    pickaxeName:   axeSkin  ? axeSkin.name : 'Basic Pickaxe',
    lanternReach:  [6,7,8,9,11,13,16][li] ?? 6,
    lanternColor:  lanSkin  ? RARITY_COLORS[lanSkin.rarity]  : '#cc9922',
    gloveColor:    glovSkin ? RARITY_COLORS[glovSkin.rarity] : '#7a4f28',
  }
}

// ── Texture system ────────────────────────────────────────────────────────────

const TEX = 64

function smoothNoise(x: number, y: number, scale: number, seed: number): number {
  const hash = (a: number, b: number) => {
    let n = (((a * 1619 + b * 31337) ^ (seed * 2053)) ^ 0x9e3779b9) >>> 0
    n = (Math.imul(n ^ (n >>> 16), 0x45d9f3b)) >>> 0
    n = (Math.imul(n ^ (n >>> 16), 0x45d9f3b)) >>> 0
    return (n ^ (n >>> 16)) / 0xffffffff
  }
  const ix = Math.floor(x / scale), iy = Math.floor(y / scale)
  const fx = x / scale - ix, fy = y / scale - iy
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy)
  return hash(ix,iy)*(1-u)*(1-v) + hash(ix+1,iy)*u*(1-v) + hash(ix,iy+1)*(1-u)*v + hash(ix+1,iy+1)*u*v
}

type RGB = [number, number, number]

function makeTex(colors: RGB[], octaves: [number, number][], seed: number): Uint8ClampedArray {
  const data = new Uint8ClampedArray(TEX * TEX * 4)
  for (let y = 0; y < TEX; y++) {
    for (let x = 0; x < TEX; x++) {
      let v = 0, wt = 0
      for (const [sc, w] of octaves) { v += smoothNoise(x, y, sc, seed) * w; wt += w }
      v = Math.max(0, Math.min(1, v / wt))
      const t = v * (colors.length - 1)
      const ci = Math.min(colors.length - 2, Math.floor(t))
      const ct = t - ci
      const [r0,g0,b0] = colors[ci], [r1,g1,b1] = colors[ci+1]
      const i = (y * TEX + x) * 4
      data[i]   = Math.round(r0 + (r1-r0) * ct)
      data[i+1] = Math.round(g0 + (g1-g0) * ct)
      data[i+2] = Math.round(b0 + (b1-b0) * ct)
      data[i+3] = 255
    }
  }
  return data
}

let _textures: Record<string, Uint8ClampedArray> | null = null
function getTextures(): Record<string, Uint8ClampedArray> {
  if (_textures) return _textures
  return (_textures = {
    wall:  makeTex([[18,12,38],[60,44,95],[32,22,60],[72,52,108],[22,15,44]], [[18,1],[9,0.5],[4,0.25]], 1337),
    floor: makeTex([[8,6,18],[20,15,32],[12,9,24],[18,13,30]], [[22,1],[11,0.4],[5,0.2]], 2053),
    ceil:  makeTex([[3,2,8],[8,6,16],[5,3,11]], [[22,1],[11,0.4]], 3079),
    ore_s: makeTex([[45,25,5],[105,68,12],[68,42,9],[125,84,18],[48,27,6]], [[7,1],[3,0.5]], 4111),
    ore_m: makeTex([[85,55,3],[178,132,20],[125,92,12],[205,152,28],[90,58,4]], [[7,1],[3,0.5]], 5153),
    ore_l: makeTex([[120,85,3],[238,182,30],[180,140,20],[252,204,45],[130,95,5],[255,215,55]], [[7,1],[3,0.5]], 6197),
    exit:  makeTex([[20,6,68],[62,20,165],[38,10,112],[82,28,188],[24,8,80]], [[7,1],[3,0.5]], 7243),
  })
}

let _imgBuf: { data: ImageData; w: number; h: number } | null = null

// ── First-person held items ───────────────────────────────────────────────────

function drawGlove(ctx: CanvasRenderingContext2D, color: string, thumbRight: boolean) {
  // Knuckle ridge
  const dk = shadeHex(color, -30)
  ctx.fillStyle = dk
  ctx.beginPath(); ctx.roundRect(-20, -14, 40, 40, 6); ctx.fill()
  // Palm face
  ctx.fillStyle = color
  ctx.beginPath(); ctx.roundRect(-18, -10, 36, 36, 5); ctx.fill()
  // Four fingers
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? color : dk
    ctx.beginPath(); ctx.roundRect(-15 + i * 9, -26, 8, 20, 4); ctx.fill()
  }
  // Thumb
  ctx.fillStyle = dk
  ctx.beginPath()
  if (thumbRight) { ctx.roundRect(18, -4, 14, 24, 4) }
  else            { ctx.roundRect(-32, -4, 14, 24, 4) }
  ctx.fill()
  // Stitch lines
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.2
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.moveTo(-9 + i * 10, -10); ctx.lineTo(-9 + i * 10, 26); ctx.stroke()
  }
}

function shadeHex(hex: string, amt: number): string {
  const n = parseInt(hex.replace('#',''), 16)
  const r = Math.max(0, Math.min(255, (n >> 16) + amt))
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amt))
  const b = Math.max(0, Math.min(255, (n & 0xff) + amt))
  return `rgb(${r},${g},${b})`
}

function drawPickaxe(ctx: CanvasRenderingContext2D, W: number, H: number, bobY: number, swingAge: number, pickColor: string, gloveColor: string) {
  // Anchor off the bottom-right so only the upper handle + head are visible
  const sc = Math.min(W, H) / 580
  ctx.save()
  ctx.translate(W * 1.02, H * 1.08 + bobY * 1.1)
  // Swing: rotate the whole arm forward and back
  const swing = swingAge > 0 ? -Math.sin(swingAge * Math.PI) * 0.55 : 0
  ctx.rotate(swing)
  ctx.scale(sc, sc)

  // Handle direction: up-left at ~130°
  const hAngle = -2.27  // radians ≈ -130°
  const hLen   = 340
  const hx = Math.cos(hAngle) * hLen
  const hy = Math.sin(hAngle) * hLen

  // ── Handle (wood) ────────────────────────────────────────────────────────
  ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 14; ctx.shadowOffsetX = 3; ctx.shadowOffsetY = 4
  ctx.lineWidth = 20; ctx.lineCap = 'round'; ctx.strokeStyle = '#6b4415'
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(hx, hy); ctx.stroke()
  ctx.lineWidth = 7; ctx.strokeStyle = '#9a6422'; ctx.globalAlpha = 0.45
  ctx.shadowBlur = 0
  ctx.beginPath(); ctx.moveTo(-4, -2); ctx.lineTo(hx - 4, hy - 2); ctx.stroke()
  ctx.globalAlpha = 1

  // ── Gloved right hand (grips at ~38% along handle) ────────────────────────
  const gx = hx * 0.38, gy = hy * 0.38
  ctx.save()
  ctx.translate(gx, gy)
  ctx.rotate(hAngle + Math.PI * 0.5)  // align to handle
  ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 10
  ctx.scale(1.35, 1.35)
  drawGlove(ctx, gloveColor, true)
  ctx.shadowBlur = 0
  ctx.restore()

  // ── Pick head (at top of handle) ─────────────────────────────────────────
  ctx.save()
  ctx.translate(hx, hy)
  ctx.rotate(hAngle)  // head perpendicular cross-piece

  // Collar where head meets handle
  ctx.fillStyle = '#555'; ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 8
  ctx.beginPath(); ctx.roundRect(-10, -12, 20, 24, 3); ctx.fill()
  ctx.shadowBlur = 0

  // Forward pick point (longer, sharper)
  ctx.shadowColor = pickColor; ctx.shadowBlur = 18
  ctx.fillStyle = pickColor
  ctx.beginPath()
  ctx.moveTo(-10, 6); ctx.lineTo(-80, -2); ctx.lineTo(-68, 16); ctx.lineTo(-10, 20)
  ctx.closePath(); ctx.fill()

  // Back blunt end
  ctx.beginPath()
  ctx.moveTo(10, -6); ctx.lineTo(52, -2); ctx.lineTo(52, 14); ctx.lineTo(10, 18)
  ctx.closePath(); ctx.fill()

  // Metal body between the two ends
  ctx.fillStyle = '#484848'
  ctx.beginPath(); ctx.roundRect(-10, -12, 20, 36, 2); ctx.fill()

  // Highlight streak on tip
  ctx.shadowBlur = 0
  ctx.fillStyle = 'rgba(255,255,255,0.30)'
  ctx.beginPath()
  ctx.moveTo(-12, 4); ctx.lineTo(-78, -4); ctx.lineTo(-70, 2); ctx.lineTo(-12, 10)
  ctx.closePath(); ctx.fill()

  ctx.restore()
  ctx.restore()
}

function drawLantern(ctx: CanvasRenderingContext2D, W: number, H: number, bobY: number, bobTime: number, lanColor: string, gloveColor: string) {
  const sc = Math.min(W, H) / 580
  // Anchor at bottom-left, arm comes up from the screen edge
  const sway = Math.sin(bobTime * 0.82) * 0.045 + Math.sin(bobTime * 0.28) * 0.022
  ctx.save()
  ctx.translate(W * 0.10, H * 0.98 + bobY * 0.55)
  ctx.rotate(sway)
  ctx.scale(sc, sc)

  // ── Arm / forearm coming from below ──────────────────────────────────────
  ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 12; ctx.shadowOffsetX = 2; ctx.shadowOffsetY = 3
  // Sleeve (darker than glove — jacket fabric)
  ctx.fillStyle = shadeHex(gloveColor, -50)
  ctx.beginPath(); ctx.roundRect(-22, 20, 44, 90, 8); ctx.fill()
  ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0

  // ── Gloved left hand (holds handle at top of lantern) ────────────────────
  ctx.save()
  ctx.translate(0, 12)
  ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 10
  ctx.scale(1.4, 1.4)
  drawGlove(ctx, gloveColor, false)
  ctx.shadowBlur = 0
  ctx.restore()

  // ── Lantern body (hanging above the hand) ────────────────────────────────
  const lTop = -130

  // Outer ambient glow blob
  const outerGlow = ctx.createRadialGradient(0, lTop + 50, 6, 0, lTop + 50, 115)
  outerGlow.addColorStop(0, 'rgba(255,200,60,0.26)')
  outerGlow.addColorStop(0.5, 'rgba(255,140,20,0.09)')
  outerGlow.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = outerGlow; ctx.fillRect(-115, lTop - 20, 230, 210)

  // Short chain/rod from hand to cap
  ctx.strokeStyle = '#aaa'; ctx.lineWidth = 4; ctx.lineCap = 'round'
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 4
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, lTop + 14); ctx.stroke()
  ctx.shadowBlur = 0

  // Top cap
  ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4
  ctx.fillStyle = '#26200f'; ctx.strokeStyle = lanColor; ctx.lineWidth = 2.5
  ctx.beginPath(); ctx.roundRect(-22, lTop, 44, 18, 5); ctx.fill(); ctx.stroke()

  // Body frame (octagonal)
  const bw = 30, bh = 50, bt = lTop + 16
  ctx.fillStyle = '#14100a'; ctx.strokeStyle = lanColor; ctx.lineWidth = 3
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0
  ctx.beginPath()
  ctx.moveTo(-bw + 10, bt);     ctx.lineTo(bw - 10, bt)
  ctx.lineTo(bw, bt + 10);     ctx.lineTo(bw, bt + bh - 10)
  ctx.lineTo(bw - 10, bt + bh); ctx.lineTo(-bw + 10, bt + bh)
  ctx.lineTo(-bw, bt + bh - 10); ctx.lineTo(-bw, bt + 10)
  ctx.closePath(); ctx.fill(); ctx.stroke()

  // Inner flame
  const flameCy = bt + bh * 0.42
  const flame = ctx.createRadialGradient(0, flameCy, 0, 0, flameCy, 30)
  flame.addColorStop(0,   'rgba(255,248,160,1.0)')
  flame.addColorStop(0.3, 'rgba(255,200,60,0.95)')
  flame.addColorStop(0.65,'rgba(255,100,10,0.5)')
  flame.addColorStop(1,   'rgba(255,50,0,0.0)')
  ctx.fillStyle = flame
  ctx.beginPath(); ctx.roundRect(-24, bt + 2, 48, bh - 4, 4); ctx.fill()

  // Frame bars
  ctx.strokeStyle = lanColor; ctx.lineWidth = 2; ctx.globalAlpha = 0.5
  ctx.beginPath()
  ctx.moveTo(-bw, bt + bh * 0.38); ctx.lineTo(bw, bt + bh * 0.38)
  ctx.moveTo(-bw, bt + bh * 0.65); ctx.lineTo(bw, bt + bh * 0.65)
  ctx.moveTo(0, bt); ctx.lineTo(0, bt + bh)
  ctx.stroke(); ctx.globalAlpha = 1

  // Bottom cap
  ctx.fillStyle = '#26200f'; ctx.strokeStyle = lanColor; ctx.lineWidth = 2.2
  ctx.beginPath(); ctx.roundRect(-24, bt + bh, 48, 14, 4); ctx.fill(); ctx.stroke()

  ctx.restore()
}

// ── Raycaster + minimap ───────────────────────────────────────────────────────

function renderView(
  canvas: HTMLCanvasElement,
  cave: CaveData,
  p: PlayerRef,
  bats: { x: number; y: number }[],
  time: number,
  flash: Flash | null,
  nearOre: boolean,
  lanternReach: number,
  bobTime: number,
  swingAge: number,
  pickColor: string,
  lanternColor: string,
  gloveColor: string,
) {
  const ctx = canvas.getContext('2d')!
  const W = canvas.width, H = canvas.height
  const { tiles } = cave
  const texs = getTextures()

  // Reuse ImageData buffer when size unchanged
  if (!_imgBuf || _imgBuf.w !== W || _imgBuf.h !== H)
    _imgBuf = { data: ctx.createImageData(W, H), w: W, h: H }
  const buf = _imgBuf.data.data

  const dirX = Math.cos(p.angle), dirY = Math.sin(p.angle)
  const hfov = Math.tan(FOV / 2)
  const plX = -dirY * hfov, plY = dirX * hfov
  const halfH = H * 0.5

  const rdx0 = dirX - plX, rdy0 = dirY - plY  // leftmost ray
  const rdx1 = dirX + plX, rdy1 = dirY + plY  // rightmost ray
  const fStepX = (rdx1 - rdx0) / W
  const fStepY = (rdy1 - rdy0) / W

  // ── Floor + ceiling (per-pixel textured) ─────────────────────────────────
  for (let y = 0; y < H; y++) {
    const dy = y - halfH
    if (Math.abs(dy) < 0.5) continue  // skip horizon

    const isFloor = dy > 0
    const rowDist = halfH / Math.abs(dy)
    const fog = Math.min(1, rowDist / lanternReach)
    const fsX = rowDist * fStepX, fsY = rowDist * fStepY
    let fx = p.x + rowDist * rdx0, fy = p.y + rowDist * rdy0

    const tex = isFloor ? texs.floor : texs.ceil
    const brightness = isFloor ? (1 - fog) * 0.42 : (1 - fog) * 0.14
    const warmR = isFloor ? (1 - fog) * 16 : 0
    const warmG = isFloor ? (1 - fog) * 8  : 0

    const rowOff = y * W * 4
    for (let x = 0; x < W; x++) {
      const tx = (((Math.floor(fx * TEX) % TEX) + TEX) % TEX)
      const ty = (((Math.floor(fy * TEX) % TEX) + TEX) % TEX)
      const ti = (ty * TEX + tx) * 4
      const i  = rowOff + x * 4
      buf[i]   = Math.min(255, tex[ti]   * brightness + warmR)
      buf[i+1] = Math.min(255, tex[ti+1] * brightness + warmG)
      buf[i+2] = Math.min(255, tex[ti+2] * brightness)
      buf[i+3] = 255
      fx += fsX; fy += fsY
    }
  }

  // ── Wall pass (DDA + per-pixel texture) ───────────────────────────────────
  const zBuf = new Float32Array(W)

  for (let sx = 0; sx < W; sx++) {
    const camX = 2 * sx / W - 1
    const rdx = dirX + plX * camX
    const rdy = dirY + plY * camX

    let mx = Math.floor(p.x), my = Math.floor(p.y)
    const ddx = rdx === 0 ? 1e30 : Math.abs(1 / rdx)
    const ddy = rdy === 0 ? 1e30 : Math.abs(1 / rdy)
    const stepX = rdx < 0 ? -1 : 1, stepY = rdy < 0 ? -1 : 1
    let sdx = rdx < 0 ? (p.x - mx) * ddx : (mx + 1 - p.x) * ddx
    let sdy = rdy < 0 ? (p.y - my) * ddy : (my + 1 - p.y) * ddy

    let hit = false, side = 0, hitTile: TileType = 'wall'
    for (let step = 0; step < 40 && !hit; step++) {
      if (sdx < sdy) { sdx += ddx; mx += stepX; side = 0 }
      else            { sdy += ddy; my += stepY; side = 1 }
      if (mx < 0 || my < 0 || mx >= cave.W || my >= cave.H) break
      const t = tiles[my][mx]
      if (t !== 'floor' && t !== 'spike') { hit = true; hitTile = t }
    }

    if (!hit) { zBuf[sx] = 1e30; continue }

    const perp = side === 0
      ? (mx - p.x + (1 - stepX) / 2) / rdx
      : (my - p.y + (1 - stepY) / 2) / rdy
    zBuf[sx] = perp

    // Texture X coordinate
    let wallX = side === 0 ? (p.y + perp * rdy) : (p.x + perp * rdx)
    wallX -= Math.floor(wallX)
    let texX = Math.floor(wallX * TEX)
    if (side === 0 && rdx > 0) texX = TEX - 1 - texX
    if (side === 1 && rdy < 0) texX = TEX - 1 - texX

    const lineH = H / perp
    const halfLine = lineH * 0.5
    const drawStart = Math.max(0, Math.floor(halfH - halfLine))
    const drawEnd   = Math.min(H - 1, Math.floor(halfH + halfLine))

    const fog   = Math.min(1, perp / lanternReach)
    const shade = side === 1 ? 0.60 : 1.0

    const isOre = hitTile === 'ore_s' || hitTile === 'ore_m' || hitTile === 'ore_l'
    const pulse  = hitTile === 'exit' ? (0.65 + 0.35 * Math.sin(time * 0.003)) : 1
    const oreEmitR = isOre
      ? (1 - fog) * (hitTile === 'ore_l' ? 55 : hitTile === 'ore_m' ? 38 : 20)
      : 0
    const oreEmitG = isOre
      ? (1 - fog) * (hitTile === 'ore_l' ? 38 : hitTile === 'ore_m' ? 26 : 12)
      : 0

    const texKey = hitTile === 'wall' ? 'wall'
      : hitTile === 'ore_s' ? 'ore_s' : hitTile === 'ore_m' ? 'ore_m'
      : hitTile === 'ore_l' ? 'ore_l' : 'exit'
    const tex = texs[texKey]

    // Warm lantern tint on close surfaces
    const warmR = (1 - fog) * 22 * shade
    const warmG = (1 - fog) * 11 * shade

    for (let y = drawStart; y <= drawEnd; y++) {
      // Bilinear Y interpolation — eliminates hard pixel bands at close range
      const texYf = ((y - halfH + halfLine) / lineH) * TEX
      const ty0 = Math.min(TEX - 1, Math.max(0, texYf | 0))
      const ty1 = Math.min(TEX - 1, ty0 + 1)
      const tyFrac = texYf - (texYf | 0)
      const ti0 = (ty0 * TEX + texX) * 4
      const ti1 = (ty1 * TEX + texX) * 4
      const tr = tex[ti0]   * (1 - tyFrac) + tex[ti1]   * tyFrac
      const tg = tex[ti0+1] * (1 - tyFrac) + tex[ti1+1] * tyFrac
      const tb = tex[ti0+2] * (1 - tyFrac) + tex[ti1+2] * tyFrac

      const edgeFade = Math.min(1, (y - drawStart + 1) / 6, (drawEnd - y + 1) / 6)
      const bright = (1 - fog) * shade * pulse * edgeFade

      const i = (y * W + sx) * 4
      buf[i]   = Math.min(255, tr * bright + warmR + oreEmitR)
      buf[i+1] = Math.min(255, tg * bright + warmG + oreEmitG)
      buf[i+2] = Math.min(255, tb * bright + (hitTile === 'exit' ? oreEmitR * 1.8 : 0))
      buf[i+3] = 255
    }
  }

  ctx.putImageData(_imgBuf.data, 0, 0)

  // ── Bat sprites (billboard, drawn over pixel buffer) ──────────────────────
  const invDet = 1 / (plX * dirY - dirX * plY)
  const sortedBats = [...bats].sort(
    (a, b) => ((b.x-p.x)**2+(b.y-p.y)**2) - ((a.x-p.x)**2+(a.y-p.y)**2)
  )

  for (const bat of sortedBats) {
    const rx = bat.x - p.x, ry = bat.y - p.y
    const tx2 =  invDet * (dirY * rx - dirX * ry)
    const ty2 =  invDet * (-plY * rx + plX * ry)
    if (ty2 <= 0.15) continue

    const screenX = Math.floor(W / 2 * (1 + tx2 / ty2))
    const sprH = Math.abs(Math.floor(H / ty2))
    const sprW = Math.floor(sprH * 0.72)
    const sx0 = screenX - (sprW >> 1)
    const sx1 = screenX + (sprW >> 1)
    const sy0 = Math.floor(halfH - sprH / 2)
    const sy1 = Math.floor(halfH + sprH / 2)
    const alpha = Math.max(0, Math.min(0.92, 1 - ty2 / 7))

    for (let cx = Math.max(0,sx0); cx <= Math.min(W-1,sx1); cx++) {
      if (zBuf[cx] <= ty2) continue
      const t = (cx - sx0) / Math.max(1, sx1 - sx0)
      const body = t > 0.27 && t < 0.73
      ctx.fillStyle = body ? `rgba(90,50,130,${alpha})` : `rgba(55,30,88,${alpha})`
      ctx.fillRect(cx, Math.max(0,sy0), 1, Math.max(0, Math.min(H,sy1) - Math.max(0,sy0)))
      if (body) {
        const eyeY = Math.max(0, sy0 + Math.floor((sy1-sy0)*0.22))
        ctx.fillStyle = `rgba(255,60,60,${alpha})`
        ctx.fillRect(cx, eyeY, 1, Math.max(1, Math.floor((sy1-sy0)*0.11)))
      }
    }
  }

  // ── Vignette ──────────────────────────────────────────────────────────────
  const vig = ctx.createRadialGradient(W/2, H/2, H*0.28, W/2, H/2, H*0.82)
  vig.addColorStop(0, 'rgba(0,0,0,0)')
  vig.addColorStop(1, 'rgba(0,0,0,0.72)')
  ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H)

  // ── Crosshair ─────────────────────────────────────────────────────────────
  const cx = W / 2, cy = H / 2
  const crossCol = nearOre ? 'rgba(255,210,40,0.92)' : 'rgba(255,255,255,0.45)'
  ctx.fillStyle = crossCol
  ctx.fillRect(cx-10, cy-1, 7, 2); ctx.fillRect(cx+4, cy-1, 7, 2)
  ctx.fillRect(cx-1, cy-10, 2, 7); ctx.fillRect(cx-1, cy+4, 2, 7)

  // ── Mining prompt ─────────────────────────────────────────────────────────
  if (nearOre) {
    ctx.fillStyle = 'rgba(255,200,40,0.85)'
    ctx.font = `${Math.floor(H * 0.044)}px VT323, monospace`
    ctx.textAlign = 'center'; ctx.textBaseline = 'top'
    ctx.fillText('⛏  CLICK TO MINE', W / 2, cy + 20)
  }

  // ── Ore / damage flash ────────────────────────────────────────────────────
  if (flash) {
    const age = Date.now() - flash.born
    if (age < 1400) {
      ctx.globalAlpha = Math.max(0, 1 - age / 1400)
      ctx.fillStyle = flash.color
      ctx.font = `bold ${Math.floor(H * 0.08)}px VT323, monospace`
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(flash.text, W / 2, cy - 48 - age * 0.025)
      ctx.globalAlpha = 1
    }
  }

  // ── Minimap (bottom-right) ────────────────────────────────────────────────
  const MS = Math.max(2, Math.floor(Math.min(W, H) / 80))
  const mw = cave.W * MS, mh = cave.H * MS
  const ox = W - mw - 10, oy = H - mh - 10
  ctx.fillStyle = 'rgba(0,0,0,0.62)'
  ctx.fillRect(ox - 2, oy - 2, mw + 4, mh + 4)

  for (let y = 0; y < cave.H; y++) {
    for (let x = 0; x < cave.W; x++) {
      const t = tiles[y][x]
      ctx.fillStyle =
        t==='wall'  ? '#0e0a1e' : t==='floor' ? '#241c3e' :
        t==='ore_s' ? '#6e5012' : t==='ore_m' ? '#9e7216' :
        t==='ore_l' ? '#d4aa14' : t==='spike' ? '#6e0e0e' :
        t==='exit'  ? '#4a20a0' : '#0e0a1e'
      ctx.fillRect(ox + x*MS, oy + y*MS, MS, MS)
    }
  }
  ctx.fillStyle = '#ff5555'
  for (const bat of bats) ctx.fillRect(ox+bat.x*MS-1, oy+bat.y*MS-1, 3, 3)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(ox + p.x*MS - 2, oy + p.y*MS - 2, 4, 4)
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(ox+p.x*MS, oy+p.y*MS)
  ctx.lineTo(ox+(p.x+Math.cos(p.angle)*2.5)*MS, oy+(p.y+Math.sin(p.angle)*2.5)*MS)
  ctx.stroke()

  // ── First-person held items ───────────────────────────────────────────────
  const bobY = Math.sin(bobTime) * 11
  drawLantern(ctx, W, H, bobY, bobTime, lanternColor, gloveColor)
  drawPickaxe(ctx, W, H, bobY, swingAge, pickColor, gloveColor)
}

// ── MineScreen ────────────────────────────────────────────────────────────────

export default function MineScreen() {
  const [phase, setPhase]   = useState<'lobby'|'playing'|'dead'|'escaped'>('lobby')
  const [runOre, setRunOre] = useState(0)
  const [hp, setHp]         = useState(3)
  const [depth, setDepth]   = useState(1)
  const [locked, setLocked] = useState(false)

  const canvasRef    = useRef<HTMLCanvasElement>(null)
  const animRef      = useRef(0)
  const caveRef      = useRef<CaveData | null>(null)
  const batsRef      = useRef<{x:number;y:number}[]>([])
  const keysRef      = useRef(new Set<string>())
  const pRef         = useRef<PlayerRef>({ x:0,y:0,angle:0,hp:3,maxHp:3,runOre:0 })
  const dmgRef       = useRef(false)
  const flashRef     = useRef<Flash|null>(null)
  const nearOreRef   = useRef(false)
  const bobTimeRef   = useRef(0)
  const mineClickRef = useRef(false)   // set true on left-click while locked
  const swingStartRef= useRef(-9999)   // RAF timestamp of last mine click

  const equipped           = useGameStore(s => s.equipped)
  const inventory          = useGameStore(s => s.inventory)
  const bankRunOre         = useGameStore(s => s.bankRunOre)
  const unlockAchievement  = useGameStore(s => s.unlockAchievement)
  const totalOreDustEarned = useGameStore(s => s.totalOreDustEarned)
  const unlockedAch        = useGameStore(s => s.unlockedAchievements)

  const stats    = useMemo(() => computeStats(equipped, inventory), [equipped, inventory])
  const statsRef = useRef(stats); statsRef.current = stats

  // Ore achievements
  useEffect(() => {
    if (totalOreDustEarned >= 1000    && !unlockedAch.includes('ore_1k'))   unlockAchievement('ore_1k')
    if (totalOreDustEarned >= 100000  && !unlockedAch.includes('ore_100k')) unlockAchievement('ore_100k')
    if (totalOreDustEarned >= 1000000 && !unlockedAch.includes('ore_1m'))   unlockAchievement('ore_1m')
  }, [totalOreDustEarned, unlockedAch, unlockAchievement])

  // ── Keyboard ──────────────────────────────────────────────────────────────
  useEffect(() => {
    const dn = (e: KeyboardEvent) => {
      keysRef.current.add(e.key)
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault()
    }
    const up = (e: KeyboardEvent) => keysRef.current.delete(e.key)
    window.addEventListener('keydown', dn)
    window.addEventListener('keyup', up)
    return () => { window.removeEventListener('keydown', dn); window.removeEventListener('keyup', up) }
  }, [])

  // ── Mouse look ────────────────────────────────────────────────────────────
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (document.pointerLockElement === canvasRef.current)
        pRef.current.angle += e.movementX * 0.0028
    }
    const onLock = () => setLocked(document.pointerLockElement === canvasRef.current)
    document.addEventListener('mousemove', onMove)
    document.addEventListener('pointerlockchange', onLock)
    return () => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('pointerlockchange', onLock)
    }
  }, [])

  // ── Start run ─────────────────────────────────────────────────────────────
  const startRun = useCallback((fromDepth: number) => {
    const seed = Math.floor(Math.random() * 1_000_000)
    const cave = generateCave(fromDepth, seed)
    caveRef.current = cave
    batsRef.current = cave.batSpawns.map(b => ({ ...b }))
    const { maxHp } = statsRef.current
    pRef.current = { x: cave.playerStart.x, y: cave.playerStart.y, angle: 0, hp: maxHp, maxHp, runOre: 0 }
    dmgRef.current = false; flashRef.current = null; nearOreRef.current = false
    setPhase('playing'); setRunOre(0); setHp(maxHp); setDepth(fromDepth)
    if (!useGameStore.getState().unlockedAchievements.includes('first_click'))
      useGameStore.getState().unlockAchievement('first_click')
  }, [])

  // ── Game loop ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (phase !== 'playing') { cancelAnimationFrame(animRef.current); return }
    const canvas = canvasRef.current!
    let prev = 0

    const loop = (time: number) => {
      const dt = Math.min((time - prev) / 1000, 0.05)
      prev = time

      // Responsive canvas size
      const cw = canvas.clientWidth || 640, ch = canvas.clientHeight || 400
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch }

      const cave = caveRef.current!
      const p = pRef.current
      const keys = keysRef.current
      const { tiles } = cave

      // Rotation
      if (keys.has('ArrowLeft'))  p.angle -= 2.4 * dt
      if (keys.has('ArrowRight')) p.angle += 2.4 * dt

      // Translation
      const speed = 3.5 * dt, strafe = 2.8 * dt
      const dx = Math.cos(p.angle), dy = Math.sin(p.angle)
      const sx = -dy, sy = dx  // left-strafe vector
      let mx = 0, my = 0
      if (keys.has('w')||keys.has('W')||keys.has('ArrowUp'))   { mx+=dx*speed;  my+=dy*speed  }
      if (keys.has('s')||keys.has('S')||keys.has('ArrowDown')) { mx-=dx*speed;  my-=dy*speed  }
      if (keys.has('a')||keys.has('A'))                         { mx-=sx*strafe; my-=sy*strafe }
      if (keys.has('d')||keys.has('D'))                         { mx+=sx*strafe; my+=sy*strafe }

      // Slide collision (X and Y independent, margin 0.22)
      const M = 0.22
      const nx = p.x + mx, ny = p.y + my
      if (!isSolid(tiles,nx+Math.sign(mx)*M,p.y+M) && !isSolid(tiles,nx+Math.sign(mx)*M,p.y-M)) p.x = nx
      if (!isSolid(tiles,p.x+M,ny+Math.sign(my)*M) && !isSolid(tiles,p.x-M,ny+Math.sign(my)*M)) p.y = ny

      const tx = Math.floor(p.x), ty = Math.floor(p.y)

      // Spike
      if (tiles[ty]?.[tx] === 'spike' && !dmgRef.current) {
        p.hp -= 1; setHp(p.hp)
        flashRef.current = { text: '💥 OUCH!', color: '#ff4444', born: Date.now() }
        dmgRef.current = true; setTimeout(() => { dmgRef.current = false }, 900)
        if (p.hp <= 0) { setPhase('dead'); setRunOre(p.runOre); return }
      }

      // Scan adjacent tiles for ore proximity and exit
      let nearOre = false
      const DIRS = [[0,-1],[0,1],[-1,0],[1,0]] as const
      for (const [ddx, ddy] of DIRS) {
        const nx2 = tx + ddx, ny2 = ty + ddy
        if (nx2 < 0 || ny2 < 0 || nx2 >= cave.W || ny2 >= cave.H) continue
        const nTile = tiles[ny2][nx2]
        const faceDist = ddx===1 ? nx2-p.x : ddx===-1 ? p.x-(nx2+1) : ddy===1 ? ny2-p.y : p.y-(ny2+1)
        if ((nTile === 'ore_s' || nTile === 'ore_m' || nTile === 'ore_l') && faceDist < 0.9) nearOre = true
        if (nTile === 'exit' && faceDist < 0.6) { setPhase('escaped'); setRunOre(p.runOre); setHp(p.hp); return }
      }
      nearOreRef.current = nearOre

      // Click-to-mine — consume the pending click flag
      if (mineClickRef.current) {
        mineClickRef.current = false
        if (nearOre) {
          for (const [ddx, ddy] of DIRS) {
            const nx2 = tx + ddx, ny2 = ty + ddy
            if (nx2 < 0 || ny2 < 0 || nx2 >= cave.W || ny2 >= cave.H) continue
            const nTile = tiles[ny2][nx2]
            const faceDist = ddx===1 ? nx2-p.x : ddx===-1 ? p.x-(nx2+1) : ddy===1 ? ny2-p.y : p.y-(ny2+1)
            if ((nTile === 'ore_s' || nTile === 'ore_m' || nTile === 'ore_l') && faceDist < 0.9) {
              const earned = Math.floor((cave.oreValues[`${nx2},${ny2}`] ?? 50) * statsRef.current.oreMultiplier)
              p.runOre += earned
              tiles[ny2][nx2] = 'floor'
              setRunOre(p.runOre)
              flashRef.current = {
                text: `⛏ +${fmt(earned)}`,
                color: nTile==='ore_l' ? '#ffe04a' : nTile==='ore_m' ? '#d4af37' : '#b8962a',
                born: Date.now(),
              }
              break
            }
          }
        }
        swingStartRef.current = time  // trigger swing animation even on miss
      }

      // Bats — smooth pursuit
      batsRef.current = batsRef.current.map(bat => {
        const bdx = p.x - bat.x, bdy = p.y - bat.y
        const dist = Math.hypot(bdx, bdy)
        if (dist < 0.01) return bat
        const spd = (dist > 6 ? 0.6 : 1.3) * dt
        const nbx = bat.x + (bdx/dist)*spd, nby = bat.y + (bdy/dist)*spd
        if (!isSolid(tiles,nbx,nby)) return {x:nbx,y:nby}
        if (!isSolid(tiles,nbx,bat.y)) return {x:nbx,y:bat.y}
        if (!isSolid(tiles,bat.x,nby)) return {x:bat.x,y:nby}
        return bat
      })

      // Bat damage
      for (const bat of batsRef.current) {
        if (Math.hypot(bat.x-p.x, bat.y-p.y) < 0.55 && !dmgRef.current) {
          p.hp -= 1; setHp(p.hp)
          flashRef.current = { text: '🦇  BAT ATTACK!', color: '#cc44ff', born: Date.now() }
          dmgRef.current = true; setTimeout(() => { dmgRef.current = false }, 900)
          if (p.hp <= 0) { setPhase('dead'); setRunOre(p.runOre); return }
          break
        }
      }

      // Bob walk cycle
      const isMoving = mx !== 0 || my !== 0
      if (isMoving) bobTimeRef.current += dt * 7.5

      // Swing age: 0→1 over 380ms after a mine click
      const swingAge = Math.max(0, Math.min(1, (time - swingStartRef.current) / 380))

      const s = statsRef.current
      renderView(canvas, cave, p, batsRef.current, time, flashRef.current, nearOreRef.current,
        s.lanternReach, bobTimeRef.current, swingAge, s.pickaxeColor, s.lanternColor, s.gloveColor)
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(animRef.current)
  }, [phase])

  // ── Lobby ─────────────────────────────────────────────────────────────────
  if (phase === 'lobby') return (
    <div style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', background:'var(--bg-dark)', gap:24, fontFamily:'VT323, monospace' }}>
      <div style={{ fontSize:52, color:'#8847ff', textShadow:'0 0 40px #8847ff55', letterSpacing:3 }}>
        ⛏ MINE EXPEDITION
      </div>
      <div style={{ color:'var(--text-dim)', fontSize:22 }}>
        Walk the cave · Mine glowing walls · Survive
      </div>

      <div style={{ background:'var(--bg-card)', border:'1px solid var(--border)', borderRadius:10, padding:'20px 40px', display:'flex', flexDirection:'column', gap:10, minWidth:360 }}>
        <div style={{ color:'var(--text-dim)', fontSize:15, letterSpacing:2, marginBottom:4 }}>MINER STATS</div>
        <div style={{ color:'var(--text)', fontSize:22 }}>
          ⛏ ORE BONUS: <span style={{ color:stats.pickaxeColor }}>×{stats.oreMultiplier.toFixed(1)}</span>
          <span style={{ color:'var(--text-dim)', fontSize:15 }}> ({stats.pickaxeName})</span>
        </div>
        <div style={{ color:'var(--text)', fontSize:22 }}>
          ❤ MAX HP: <span style={{ color:'#cc4444' }}>{'❤'.repeat(stats.maxHp)}</span>
        </div>
        <div style={{ height:1, background:'var(--border)', margin:'6px 0' }} />
        <div style={{ color:'var(--text-dim)', fontSize:16, lineHeight:'1.5' }}>
          Escape → bank 100% ore + go deeper<br />
          Die → bank 50% ore, depth resets
        </div>
      </div>

      <div style={{ background:'var(--bg-card)', border:'1px solid var(--border)', borderRadius:8, padding:'12px 28px', fontSize:16, color:'var(--text-dim)', textAlign:'center', lineHeight:'1.7' }}>
        <span style={{ color:'var(--text)' }}>WASD</span> Move &nbsp;·&nbsp;
        <span style={{ color:'var(--text)' }}>← →</span> Turn &nbsp;·&nbsp;
        <span style={{ color:'var(--text)' }}>Click</span> Mouse look (ESC to unlock)<br />
        Approach <span style={{ color:'#d4af37' }}>gold walls</span> then <span style={{ color:'var(--text)' }}>click</span> to mine &nbsp;·&nbsp;
        Touch <span style={{ color:'#8847ff' }}>purple wall</span> to escape
      </div>

      <button className="btn" onClick={() => startRun(1)} style={{ fontSize:30, padding:'14px 52px', letterSpacing:4, marginTop:8 }}>
        BEGIN DESCENT
      </button>
    </div>
  )

  // ── Run complete ──────────────────────────────────────────────────────────
  if (phase === 'dead' || phase === 'escaped') {
    const escaped = phase === 'escaped'
    const toBank  = escaped ? runOre : Math.floor(runOre * 0.5)
    const handleBank   = () => { if (toBank > 0) bankRunOre(toBank); setPhase('lobby') }
    const handleDeeper = () => { if (toBank > 0) bankRunOre(toBank); startRun(depth + 1) }

    return (
      <div style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', background:'var(--bg-dark)', gap:22, fontFamily:'VT323, monospace' }}>
        <div style={{ fontSize:58, color:escaped?'#8847ff':'#cc3333', textShadow:escaped?'0 0 40px #8847ff55':'0 0 40px #cc333355', letterSpacing:3 }}>
          {escaped ? '✦ ESCAPED! ✦' : '💀 YOU DIED'}
        </div>
        <div style={{ background:'var(--bg-card)', border:`1px solid ${escaped?'var(--accent)':'#cc3333'}`, borderRadius:10, padding:'24px 48px', display:'flex', flexDirection:'column', alignItems:'center', gap:12 }}>
          <div style={{ color:'var(--text-dim)', fontSize:18, letterSpacing:2 }}>RUN SUMMARY — DEPTH {depth}</div>
          <div style={{ color:'var(--ore-dust)', fontSize:36 }}>⛏ {fmt(runOre)} COLLECTED</div>
          {!escaped
            ? <div style={{ color:'#cc3333', fontSize:22 }}>−50% PENALTY → BANKING ⛏ {fmt(toBank)}</div>
            : <div style={{ color:'#8847ff', fontSize:22 }}>FULL HAUL → BANKING ⛏ {fmt(toBank)}</div>}
        </div>
        <div style={{ display:'flex', gap:16, marginTop:6 }}>
          {escaped && (
            <button className="btn" onClick={handleDeeper} style={{ fontSize:24, padding:'12px 32px', borderColor:'#8847ff', color:'#8847ff' }}>
              GO DEEPER (DEPTH {depth+1}) ↓
            </button>
          )}
          <button className="btn" onClick={handleBank} style={{ fontSize:24, padding:'12px 32px' }}>
            {escaped ? 'BANK & RETURN' : 'RETURN TO SURFACE'}
          </button>
        </div>
      </div>
    )
  }

  // ── Playing ───────────────────────────────────────────────────────────────
  return (
    <div style={{ flex:1, display:'flex', flexDirection:'column', background:'#05030c', overflow:'hidden', userSelect:'none' }}>
      <div style={{ display:'flex', alignItems:'center', gap:20, padding:'5px 16px', background:'rgba(0,0,0,0.75)', borderBottom:'1px solid var(--border)', flexShrink:0, fontFamily:'VT323, monospace' }}>
        <span style={{ color:'#ffd700', fontSize:20 }}>DEPTH {depth}</span>
        <span style={{ fontSize:20, letterSpacing:2 }}>
          {'❤'.repeat(hp)}{'🖤'.repeat(Math.max(0, pRef.current.maxHp - hp))}
        </span>
        <span style={{ color:'var(--ore-dust)', fontSize:20 }}>⛏ {fmt(runOre)}</span>
        <span style={{ color:locked?'#8847ff':'var(--text-dim)', fontSize:14, marginLeft:'auto' }}>
          {locked ? '🔒 MOUSE LOOK · ESC to unlock · CLICK to mine' : 'CLICK to lock mouse · WASD/ARROWS to move'}
        </span>
      </div>

      <canvas
        ref={canvasRef}
        style={{ flex:1, width:'100%', display:'block', cursor:locked?'none':'crosshair' }}
        onMouseDown={e => {
          if (e.button !== 0) return
          const canvas = canvasRef.current!
          if (document.pointerLockElement === canvas) {
            mineClickRef.current = true
          } else {
            canvas.requestPointerLock()
          }
        }}
      />
    </div>
  )
}
